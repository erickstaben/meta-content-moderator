import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import {
  IngestionEventSource,
  IngestionEventStatus,
  Prisma,
  QueueJobStatus,
  SocialConnection,
  SocialConnectionStatus,
} from '@prisma/client';
import { Queue } from 'bullmq';
import { TenantGuardrailsService } from '../../common/guardrails/tenant-guardrails.service';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramRateLimitService } from '../instagram/instagram-rate-limit.service';
import { InstagramService } from '../instagram/instagram.service';
import { InstagramMedia } from '../instagram/types/instagram.types';
import { IngestionNormalizerService } from './ingestion-normalizer.service';
import { INGESTION_JOB_NAMES } from './ingestion-queue.types';
import { NormalizedSocialEvent } from './types/normalized-social-event';

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly normalizer: IngestionNormalizerService,
    private readonly instagramService: InstagramService,
    private readonly instagramRateLimit: InstagramRateLimitService,
    private readonly consultantsService: ConsultantsService,
    private readonly tenantGuardrails: TenantGuardrailsService,
    @InjectQueue(QUEUE_NAMES.INGESTION) private readonly ingestionQueue: Queue,
    @InjectQueue(QUEUE_NAMES.MEDIA_PREPARATION)
    private readonly mediaPreparationQueue: Queue,
  ) {}

  async receiveWebhookPayload(payload: unknown): Promise<{ accepted: number; skipped: number }> {
    const entries = this.extractWebhookEntries(payload);
    let accepted = 0;
    let skipped = 0;

    for (const entry of entries) {
      const connection = await this.findConnectionByExternalUserId(entry.externalUserId);
      if (!connection) {
        skipped += 1;
        continue;
      }

      const created = await this.recordMediaEvent({
        tenantId: connection.tenantId,
        licensedProfileId: connection.licensedProfileId,
        socialConnectionId: connection.id,
        source: IngestionEventSource.WEBHOOK,
        externalEventId: entry.externalEventId,
        externalMediaId: entry.externalMediaId,
        rawPayload: entry.rawPayload,
      });

      if (created) {
        accepted += 1;
      } else {
        skipped += 1;
      }
    }

    return { accepted, skipped };
  }

  async syncConnection(socialConnectionId: string): Promise<{ ingested: number }> {
    const connection = await this.prisma.socialConnection.findUnique({
      where: { id: socialConnectionId },
      include: { licensedProfile: { select: { disabledAt: true } } },
    });

    if (
      !connection ||
      connection.status !== SocialConnectionStatus.ACTIVE ||
      connection.licensedProfile.disabledAt
    ) {
      return { ingested: 0 };
    }

    const fresh = await this.consultantsService.ensureInstagramTokenFresh(connection);
    if (fresh.status !== SocialConnectionStatus.ACTIVE) {
      this.logger.warn(`Skipping sync for connection ${connection.id}: ${fresh.status}`);
      return { ingested: 0 };
    }

    this.instagramRateLimit.assertAllowed(fresh.tenantId);
    const mediaList = await this.instagramService.getUserMedia(
      fresh.externalUserId,
      fresh.accessToken,
    );

    let ingested = 0;
    for (const media of mediaList) {
      const created = await this.recordMediaEvent({
        tenantId: fresh.tenantId,
        licensedProfileId: fresh.licensedProfileId,
        socialConnectionId: fresh.id,
        source: IngestionEventSource.SYNC,
        externalEventId: media.id,
        externalMediaId: media.id,
        rawPayload: media as unknown as Prisma.InputJsonValue,
        media,
        externalUserId: fresh.externalUserId,
      });
      if (created) {
        ingested += 1;
      }
    }

    await this.prisma.socialConnection.update({
      where: { id: fresh.id },
      data: { lastSyncedAt: new Date() },
    });

    return { ingested };
  }

  async syncAllActiveConnections(licensedProfileId?: string): Promise<{
    connections: number;
    ingested: number;
  }> {
    const connections = await this.prisma.socialConnection.findMany({
      where: {
        platform: 'instagram',
        status: SocialConnectionStatus.ACTIVE,
        licensedProfile: { disabledAt: null },
        ...(licensedProfileId ? { licensedProfileId } : {}),
      },
      select: { id: true },
    });

    let ingested = 0;
    for (const { id } of connections) {
      const result = await this.syncConnection(id);
      ingested += result.ingested;
    }

    return { connections: connections.length, ingested };
  }

  async syncLicensedProfile(licensedProfileId: string): Promise<{
    connections: number;
    ingested: number;
  }> {
    return this.syncAllActiveConnections(licensedProfileId);
  }

  async processIngestionEvent(ingestionEventId: string): Promise<void> {
    const event = await this.prisma.ingestionEvent.findUnique({
      where: { id: ingestionEventId },
    });

    if (!event || event.status === IngestionEventStatus.QUEUED) {
      return;
    }

    if (!event.licensedProfileId) {
      await this.markFailed(event.id, 'Missing licensed profile for ingestion event');
      return;
    }

    try {
      const normalized = this.resolveNormalizedPayload(event);
      await this.prisma.ingestionEvent.update({
        where: { id: event.id },
        data: {
          normalizedPayload: normalized as unknown as Prisma.InputJsonValue,
          status: IngestionEventStatus.NORMALIZED,
        },
      });

      const mediaAsset = await this.prisma.mediaAsset.upsert({
        where: {
          tenantId_externalMediaId: {
            tenantId: event.tenantId,
            externalMediaId: normalized.externalMediaId,
          },
        },
        create: {
          tenantId: event.tenantId,
          licensedProfileId: event.licensedProfileId,
          externalMediaId: normalized.externalMediaId,
          mediaType: normalized.mediaType,
          title: normalized.caption ?? undefined,
          sourceUrl: normalized.sourceUrl ?? undefined,
        },
        update: {
          mediaType: normalized.mediaType,
          title: normalized.caption ?? undefined,
          sourceUrl: normalized.sourceUrl ?? undefined,
        },
      });

      const queueJob = await this.prisma.queueJob.create({
        data: {
          tenantId: event.tenantId,
          licensedProfileId: event.licensedProfileId,
          ingestionEventId: event.id,
          mediaAssetId: mediaAsset.id,
          status: QueueJobStatus.RECEIVED,
        },
      });

      await this.prisma.ingestionEvent.update({
        where: { id: event.id },
        data: {
          status: IngestionEventStatus.QUEUED,
          processedAt: new Date(),
        },
      });

      await this.mediaPreparationQueue.add(
        'prepare-media',
        { queueJobId: queueJob.id },
        { jobId: `prep-${queueJob.id}` },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown processing error';
      await this.markFailed(event.id, message);
      throw error;
    }
  }

  async listEventsForTenant(tenantId: string, limit = 50) {
    return this.prisma.ingestionEvent.findMany({
      where: { tenantId },
      orderBy: { receivedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        source: true,
        status: true,
        externalMediaId: true,
        licensedProfileId: true,
        receivedAt: true,
        processedAt: true,
        errorMessage: true,
      },
    });
  }

  async schedulePeriodicSync(): Promise<void> {
    await this.ingestionQueue.add(
      INGESTION_JOB_NAMES.SYNC_ALL,
      { name: INGESTION_JOB_NAMES.SYNC_ALL },
      {
        jobId: INGESTION_JOB_NAMES.SYNC_ALL,
        repeat: { every: 15 * 60 * 1000 },
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
    this.logger.log('Scheduled Instagram sync every 15 minutes');
  }

  private async recordMediaEvent(params: {
    tenantId: string;
    licensedProfileId: string;
    socialConnectionId: string;
    source: IngestionEventSource;
    externalEventId: string;
    externalMediaId: string;
    rawPayload: Prisma.InputJsonValue;
    media?: InstagramMedia;
    externalUserId?: string;
  }): Promise<boolean> {
    const profile = await this.prisma.licensedProfile.findFirst({
      where: { id: params.licensedProfileId, tenantId: params.tenantId },
      select: { disabledAt: true },
    });
    if (!profile || profile.disabledAt) {
      return false;
    }

    await this.tenantGuardrails.assertIngestionAllowed(params.tenantId);

    const idempotencyKey = this.normalizer.buildIdempotencyKey(
      params.tenantId,
      'instagram',
      params.externalEventId,
    );

    const existing = await this.prisma.ingestionEvent.findUnique({
      where: { idempotencyKey },
    });
    if (existing) {
      return false;
    }

    let normalizedPayload: Prisma.InputJsonValue | undefined;
    if (params.media && params.externalUserId) {
      normalizedPayload = this.normalizer.fromInstagramMedia(
        params.media,
        params.externalUserId,
      ) as unknown as Prisma.InputJsonValue;
    }

    const event = await this.prisma.ingestionEvent.create({
      data: {
        tenantId: params.tenantId,
        licensedProfileId: params.licensedProfileId,
        socialConnectionId: params.socialConnectionId,
        source: params.source,
        status: normalizedPayload
          ? IngestionEventStatus.NORMALIZED
          : IngestionEventStatus.RECEIVED,
        externalEventId: params.externalEventId,
        externalMediaId: params.externalMediaId,
        idempotencyKey,
        rawPayload: params.rawPayload,
        normalizedPayload,
      },
    });

    await this.ingestionQueue.add(
      INGESTION_JOB_NAMES.PROCESS_EVENT,
      { name: INGESTION_JOB_NAMES.PROCESS_EVENT, ingestionEventId: event.id },
      { jobId: `ingest-${event.id}` },
    );

    return true;
  }

  private resolveNormalizedPayload(event: {
    normalizedPayload: Prisma.JsonValue | null;
    rawPayload: Prisma.JsonValue;
    externalMediaId: string | null;
  }): NormalizedSocialEvent {
    if (event.normalizedPayload && typeof event.normalizedPayload === 'object') {
      return event.normalizedPayload as unknown as NormalizedSocialEvent;
    }

    const raw = event.rawPayload as InstagramMedia;
    return this.normalizer.fromInstagramMedia(raw, 'unknown');
  }

  private async markFailed(eventId: string, message: string): Promise<void> {
    await this.prisma.ingestionEvent.update({
      where: { id: eventId },
      data: {
        status: IngestionEventStatus.FAILED,
        errorMessage: message,
        processedAt: new Date(),
      },
    });
  }

  private async findConnectionByExternalUserId(
    externalUserId: string,
  ): Promise<SocialConnection | null> {
    return this.prisma.socialConnection.findFirst({
      where: {
        platform: 'instagram',
        externalUserId: String(externalUserId),
        status: SocialConnectionStatus.ACTIVE,
        licensedProfile: { disabledAt: null },
      },
    });
  }

  private extractWebhookEntries(payload: unknown): Array<{
    externalUserId: string;
    externalEventId: string;
    externalMediaId: string;
    rawPayload: Prisma.InputJsonValue;
  }> {
    if (!payload || typeof payload !== 'object') {
      return [];
    }

    const body = payload as {
      entry?: Array<{
        id?: string;
        changes?: Array<{
          field?: string;
          value?: { id?: string; media_id?: string };
        }>;
      }>;
    };

    const results: Array<{
      externalUserId: string;
      externalEventId: string;
      externalMediaId: string;
      rawPayload: Prisma.InputJsonValue;
    }> = [];

    for (const entry of body.entry ?? []) {
      const externalUserId = String(entry.id ?? '');
      for (const change of entry.changes ?? []) {
        const mediaId = change.value?.media_id ?? change.value?.id;
        if (!externalUserId || !mediaId) {
          continue;
        }
        results.push({
          externalUserId,
          externalEventId: `${externalUserId}:${mediaId}:${change.field ?? 'media'}`,
          externalMediaId: String(mediaId),
          rawPayload: change as unknown as Prisma.InputJsonValue,
        });
      }
    }

    return results;
  }
}
