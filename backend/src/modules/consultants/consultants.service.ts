import { Injectable, NotFoundException } from '@nestjs/common';
import { SocialConnection, SocialConnectionStatus } from '@prisma/client';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { InstagramService } from '../instagram/instagram.service';
import { ConsultantRecord } from './consultant.types';

@Injectable()
export class ConsultantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContextService: TenantContextService,
    private readonly instagramService: InstagramService,
  ) {}

  async findAll(): Promise<ConsultantRecord[]> {
    const tenantId = this.tenantContextService.getTenantId();
    const profiles = await this.prisma.licensedProfile.findMany({
      where: { tenantId },
      include: {
        socialConnections: {
          where: { platform: 'instagram' },
          orderBy: { updatedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return profiles
      .map((profile) => this.toConsultantRecord(profile))
      .filter((record): record is ConsultantRecord => record !== null);
  }

  async findOne(id: string, tenantId?: string): Promise<ConsultantRecord> {
    const record = await this.findOneOrNull(id, tenantId);
    if (!record) {
      throw new NotFoundException('Consultant not found');
    }
    return record;
  }

  async findByInstagramUserId(
    instagramUserId: string,
    tenantId: string,
  ): Promise<ConsultantRecord | null> {
    const externalUserId = String(instagramUserId);
    const connection = await this.prisma.socialConnection.findUnique({
      where: {
        tenantId_platform_externalUserId: {
          tenantId,
          platform: 'instagram',
          externalUserId,
        },
      },
      include: { licensedProfile: true },
    });

    if (!connection) {
      return null;
    }

    return this.toConsultantRecord({
      ...connection.licensedProfile,
      socialConnections: [connection],
    });
  }

  async connectInstagramToProfile(
    licensedProfileId: string,
    tenantId: string,
    params: {
      instagramUserId: string;
      instagramUsername: string;
      accessToken: string;
      expiresAt: Date;
    },
  ): Promise<ConsultantRecord> {
    const externalUserId = String(params.instagramUserId);
    const existingConnection = await this.prisma.socialConnection.findFirst({
      where: {
        tenantId,
        licensedProfileId,
        platform: 'instagram',
      },
    });

    if (existingConnection) {
      await this.prisma.socialConnection.update({
        where: { id: existingConnection.id },
        data: {
          externalUserId,
          username: params.instagramUsername,
          accessToken: params.accessToken,
          expiresAt: params.expiresAt,
          lastRefreshAt: new Date(),
          status: SocialConnectionStatus.ACTIVE,
        },
      });
    } else {
      await this.prisma.socialConnection.create({
        data: {
          tenantId,
          licensedProfileId,
          platform: 'instagram',
          externalUserId,
          username: params.instagramUsername,
          accessToken: params.accessToken,
          expiresAt: params.expiresAt,
          lastRefreshAt: new Date(),
          status: SocialConnectionStatus.ACTIVE,
        },
      });
    }

    await this.prisma.licensedProfile.update({
      where: { tenantId_id: { tenantId, id: licensedProfileId } },
      data: { displayName: params.instagramUsername },
    });

    return this.findOne(licensedProfileId, tenantId);
  }

  async upsertFromInstagram(
    params: {
      instagramUserId: string;
      instagramUsername: string;
      accessToken: string;
      expiresAt: Date;
    },
    tenantId: string,
  ): Promise<ConsultantRecord> {
    const externalUserId = String(params.instagramUserId);
    const existing = await this.findByInstagramUserId(externalUserId, tenantId);

    if (existing) {
      await this.prisma.socialConnection.updateMany({
        where: {
          tenantId,
          licensedProfileId: existing.id,
          platform: 'instagram',
          externalUserId,
        },
        data: {
          username: params.instagramUsername,
          accessToken: params.accessToken,
          expiresAt: params.expiresAt,
          lastRefreshAt: new Date(),
          status: SocialConnectionStatus.ACTIVE,
        },
      });
      return this.findOne(existing.id, tenantId);
    }

    const profile = await this.prisma.licensedProfile.create({
      data: {
        tenantId,
        displayName: params.instagramUsername,
        socialConnections: {
          create: {
            platform: 'instagram',
            externalUserId,
            username: params.instagramUsername,
            accessToken: params.accessToken,
            expiresAt: params.expiresAt,
            lastRefreshAt: new Date(),
            status: SocialConnectionStatus.ACTIVE,
          },
        },
      },
      include: {
        socialConnections: {
          where: { platform: 'instagram' },
          take: 1,
        },
      },
    });

    const record = this.toConsultantRecord(profile);
    if (!record) {
      throw new NotFoundException('Failed to create consultant profile');
    }
    return record;
  }

  async getPostsFromInstagram(consultantId: string) {
    const tenantId = this.tenantContextService.getTenantId();
    const connection = await this.getInstagramConnection(consultantId, tenantId);
    if (!connection) {
      throw new NotFoundException('Instagram connection not found');
    }
    const fresh = await this.ensureInstagramTokenFresh(connection);
    return this.instagramService.getUserMedia(
      fresh.externalUserId,
      fresh.accessToken,
    );
  }

  async getInstagramConnection(
    consultantId: string,
    tenantId: string,
  ): Promise<SocialConnection | null> {
    return this.prisma.socialConnection.findFirst({
      where: {
        tenantId,
        licensedProfileId: consultantId,
        platform: 'instagram',
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  /** Refresh long-lived token only when near expiry; mark NEEDS_REAUTH on failure. */
  async ensureInstagramTokenFresh(
    connection: SocialConnection,
  ): Promise<SocialConnection> {
    const refreshThresholdMs = 7 * 24 * 60 * 60 * 1000;

    if (
      connection.status === SocialConnectionStatus.NEEDS_REAUTH ||
      connection.status === SocialConnectionStatus.REVOKED ||
      connection.status === SocialConnectionStatus.EXPIRED
    ) {
      return connection;
    }

    const expiresAtMs = connection.expiresAt?.getTime() ?? 0;
    if (expiresAtMs > Date.now() + refreshThresholdMs) {
      return connection;
    }

    try {
      const refreshed = await this.instagramService.refreshLongLivedToken(
        connection.accessToken,
      );
      return this.prisma.socialConnection.update({
        where: { id: connection.id },
        data: {
          accessToken: refreshed.access_token,
          expiresAt: new Date(Date.now() + refreshed.expires_in * 1000),
          lastRefreshAt: new Date(),
          status: SocialConnectionStatus.ACTIVE,
        },
      });
    } catch {
      return this.prisma.socialConnection.update({
        where: { id: connection.id },
        data: { status: SocialConnectionStatus.NEEDS_REAUTH },
      });
    }
  }

  private async findOneOrNull(
    id: string,
    tenantId?: string,
  ): Promise<ConsultantRecord | null> {
    const resolvedTenantId = tenantId ?? this.tenantContextService.getTenantId();
    const profile = await this.prisma.licensedProfile.findFirst({
      where: { id, tenantId: resolvedTenantId },
      include: {
        socialConnections: {
          where: { platform: 'instagram' },
          orderBy: { updatedAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!profile) {
      return null;
    }

    return this.toConsultantRecord(profile);
  }

  private toConsultantRecord(profile: {
    id: string;
    createdAt: Date;
    updatedAt: Date;
    socialConnections: Array<{
      externalUserId: string;
      username: string;
      status: string;
      expiresAt: Date | null;
      lastSyncedAt: Date | null;
    }>;
  }): ConsultantRecord | null {
    const connection = profile.socialConnections[0];
    if (!connection) {
      return null;
    }

    return {
      id: profile.id,
      instagram_user_id: connection.externalUserId,
      instagram_username: connection.username,
      connection_status: connection.status,
      expires_at: connection.expiresAt,
      last_synced_at: connection.lastSyncedAt,
      created_at: profile.createdAt,
      updated_at: profile.updatedAt,
    };
  }
}
