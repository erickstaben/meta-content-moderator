import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AnalysisVerdict, QueueJobStatus } from '@prisma/client';
import { Job } from 'bullmq';
import { UsageLedgerService } from '../../common/billing/usage-ledger.service';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AnalysisService } from '../analysis/analysis.service';
import { AnalysisDispatchMessageV1 } from './types/analysis-dispatch-message';

@Processor(QUEUE_NAMES.ANALYSIS_DISPATCH)
export class AnalysisDispatchProcessor extends WorkerHost {
  private readonly logger = new Logger(AnalysisDispatchProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly usageLedger: UsageLedgerService,
    private readonly analysisService: AnalysisService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async process(job: Job<AnalysisDispatchMessageV1>): Promise<{ handedOff: boolean }> {
    const payload = job.data;
    this.logger.log(
      `Analysis dispatch v${payload.version} tenant=${payload.tenantId} media=${payload.externalMediaId}`,
    );

    await this.prisma.queueJob.update({
      where: { id: payload.queueJobId },
      data: { status: QueueJobStatus.ANALYZING },
    });

    await this.usageLedger.record({
      tenantId: payload.tenantId,
      resourceType: 'media_preparation',
      unitCostCents: 5,
      referenceId: payload.mediaAssetId,
      metadata: { storageKey: payload.storageKey },
    });

    const mockAnalyzer =
      this.configService.get<string>('MOCK_ANALYZER_ENABLED', 'true') === 'true';

    if (mockAnalyzer) {
      await this.analysisService.recordResult(payload.tenantId, {
        queueJobId: payload.queueJobId,
        mediaAssetId: payload.mediaAssetId,
        verdict: AnalysisVerdict.PASS,
        summary: 'Mock analyzer auto-approved (dev)',
      });
    } else {
      await this.prisma.queueJob.update({
        where: { id: payload.queueJobId },
        data: { status: QueueJobStatus.READY_FOR_ANALYSIS },
      });
    }

    return { handedOff: true };
  }
}
