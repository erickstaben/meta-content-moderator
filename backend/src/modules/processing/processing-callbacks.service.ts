import { Injectable, Logger } from '@nestjs/common';
import {
  AnalysisVerdict,
  Prisma,
  QueueJobStatus,
  ViolationSeverity,
} from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AnalysisService } from '../analysis/analysis.service';
import type { ProcessingCallbackEnvelope } from './processing.types';

@Injectable()
export class ProcessingCallbacksService {
  private readonly logger = new Logger(ProcessingCallbacksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly analysisService: AnalysisService,
  ) {}

  async handle(envelope: ProcessingCallbackEnvelope): Promise<{ received: boolean }> {
    const existing = await this.prisma.processingCallbackEvent.findUnique({
      where: { eventId: envelope.eventId },
    });
    if (existing) {
      return { received: true };
    }

    await this.prisma.processingCallbackEvent.create({
      data: {
        eventId: envelope.eventId,
        queueJobId: envelope.queueJobId,
        event: envelope.event,
        payload: envelope as unknown as Prisma.InputJsonValue,
      },
    });

    switch (envelope.event) {
      case 'job.succeeded':
        await this.handleSucceeded(envelope);
        break;
      case 'job.failed':
        await this.handleFailed(envelope);
        break;
      case 'job.canceled':
        await this.handleCanceled(envelope);
        break;
      default:
        this.logger.warn(`Unknown callback event: ${(envelope as { event: string }).event}`);
    }

    return { received: true };
  }

  async applyEngineTerminalState(
    queueJobId: string,
    engineJob: {
      status: string;
      error?: { code: string; message: string; retryable: boolean } | null;
    },
    tenantId: string,
    mediaAssetId: string,
  ): Promise<void> {
    if (engineJob.status === 'SUCCEEDED') {
      await this.analysisService.recordResult(tenantId, {
        queueJobId,
        mediaAssetId,
        verdict: AnalysisVerdict.PASS,
        summary: 'Reconciled from engine (no webhook received)',
      });
      return;
    }
    if (engineJob.status === 'FAILED') {
      await this.handleFailed({
        eventId: `reconcile-${queueJobId}`,
        event: 'job.failed',
        occurredAt: new Date().toISOString(),
        engineJobId: '',
        queueJobId,
        tenantId,
        mediaAssetId,
        attempts: 0,
        data: {
          error: engineJob.error ?? {
            code: 'PROCESSING_ERROR',
            message: 'Job failed (reconciled)',
            retryable: false,
          },
        },
      });
      return;
    }
    if (engineJob.status === 'CANCELED') {
      await this.handleCanceled({
        eventId: `reconcile-${queueJobId}`,
        event: 'job.canceled',
        occurredAt: new Date().toISOString(),
        engineJobId: '',
        queueJobId,
        tenantId,
        mediaAssetId,
        attempts: 0,
        data: {},
      });
    }
  }

  private async handleSucceeded(envelope: ProcessingCallbackEnvelope): Promise<void> {
    const data = envelope.data as {
      verdict?: string;
      severity?: string;
      summary?: string;
      evidence?: Record<string, unknown>;
    };

    const verdict = (data.verdict ?? 'PASS') as AnalysisVerdict;
    const severity = data.severity as ViolationSeverity | undefined;

    await this.analysisService.recordResult(envelope.tenantId, {
      queueJobId: envelope.queueJobId,
      mediaAssetId: envelope.mediaAssetId,
      verdict,
      severity,
      summary: data.summary,
      evidence: data.evidence,
    });
  }

  private async handleFailed(envelope: ProcessingCallbackEnvelope): Promise<void> {
    const error = (envelope.data as { error?: { code: string; message: string; retryable: boolean } })
      .error ?? {
      code: 'PROCESSING_ERROR',
      message: 'Processing failed',
      retryable: false,
    };

    const status = error.retryable ? QueueJobStatus.FAILED_RETRYABLE : QueueJobStatus.FAILED_FINAL;

    await this.prisma.queueJob.updateMany({
      where: { id: envelope.queueJobId, tenantId: envelope.tenantId },
      data: {
        status,
        lastError: `${error.code}: ${error.message}`,
      },
    });
  }

  private async handleCanceled(envelope: ProcessingCallbackEnvelope): Promise<void> {
    await this.prisma.queueJob.updateMany({
      where: { id: envelope.queueJobId, tenantId: envelope.tenantId },
      data: {
        status: QueueJobStatus.CANCELED,
        lastError: 'Canceled by processing engine',
      },
    });
  }
}
