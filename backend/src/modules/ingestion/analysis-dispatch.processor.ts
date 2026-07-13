import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AnalysisVerdict, QueueJobStatus } from '@prisma/client';
import { Job } from 'bullmq';
import { UsageLedgerService } from '../../common/billing/usage-ledger.service';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue.constants';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { AnalysisService } from '../analysis/analysis.service';
import { buildJobPayload } from '../processing/build-job-payload';
import { ProcessingEngineClient } from '../processing/processing-engine.client';
import { RulesService } from '../rules/rules.service';
import { AnalysisDispatchMessageV1 } from './types/analysis-dispatch-message';

@Processor(QUEUE_NAMES.ANALYSIS_DISPATCH)
export class AnalysisDispatchProcessor extends WorkerHost {
  private readonly logger = new Logger(AnalysisDispatchProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly usageLedger: UsageLedgerService,
    private readonly analysisService: AnalysisService,
    private readonly configService: ConfigService,
    private readonly engineClient: ProcessingEngineClient,
    private readonly rulesService: RulesService,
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

    if (this.engineClient.isConfigured()) {
      try {
        const ruleSet = await this.rulesService.getActiveRuleSet(payload.tenantId);
        const queueJob = await this.prisma.queueJob.findUnique({
          where: { id: payload.queueJobId },
          select: { priority: true, deadline: true },
        });
        const submitPayload = buildJobPayload(payload, ruleSet, this.configService, {
          priority: queueJob?.priority,
          deadline: queueJob?.deadline?.toISOString() ?? null,
        });
        const response = await this.engineClient.createJob(submitPayload);

        await this.prisma.queueJob.update({
          where: { id: payload.queueJobId },
          data: {
            engineJobId: response.engineJobId,
            dispatchedAt: new Date(),
            priority: response.priority,
            status: QueueJobStatus.ANALYZING,
          },
        });

        this.logger.log(
          `Submitted to engine queueJobId=${payload.queueJobId} engineJobId=${response.engineJobId}`,
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.error(`Engine submit failed queueJobId=${payload.queueJobId}: ${message}`);
        await this.prisma.queueJob.update({
          where: { id: payload.queueJobId },
          data: {
            status: QueueJobStatus.FAILED_RETRYABLE,
            lastError: message,
          },
        });
        throw err;
      }
    } else {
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
    }

    return { handedOff: true };
  }
}
