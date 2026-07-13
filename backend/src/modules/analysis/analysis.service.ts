import { Injectable, NotFoundException } from '@nestjs/common';
import {
  AlertDeliveryStatus,
  AnalysisVerdict,
  Prisma,
  QueueJobStatus,
  ViolationSeverity,
} from '@prisma/client';
import axios from 'axios';
import { AuditService } from '../../common/audit/audit.service';
import { UsageLedgerService } from '../../common/billing/usage-ledger.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { RecordAnalysisResultDto } from './dto/record-analysis-result.dto';

@Injectable()
export class AnalysisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usageLedger: UsageLedgerService,
    private readonly audit: AuditService,
  ) {}

  async recordResult(tenantId: string, dto: RecordAnalysisResultDto) {
    const job = await this.prisma.queueJob.findFirst({
      where: { id: dto.queueJobId, tenantId },
      include: { mediaAsset: true, analysisResults: true },
    });
    if (!job) {
      throw new NotFoundException('Queue job not found');
    }

    if (job.status === QueueJobStatus.COMPLETED || job.analysisResults.length > 0) {
      const existing = job.analysisResults[0];
      return { result: existing, alert: null, duplicate: true };
    }

    const result = await this.prisma.analysisResult.create({
      data: {
        tenantId,
        queueJobId: job.id,
        mediaAssetId: dto.mediaAssetId,
        verdict: dto.verdict,
        severity: dto.severity,
        summary: dto.summary,
        evidence: dto.evidence as Prisma.InputJsonValue | undefined,
      },
    });

    await this.prisma.queueJob.update({
      where: { id: job.id },
      data: { status: QueueJobStatus.COMPLETED },
    });

    await this.usageLedger.record({
      tenantId,
      resourceType: 'analysis_job',
      unitCostCents: 10,
      referenceId: result.id,
    });

    let alert = null;
    if (dto.verdict === AnalysisVerdict.FAIL) {
      alert = await this.createViolationAlert(tenantId, job.licensedProfileId, result);
    }

    await this.audit.log({
      tenantId,
      action: 'analysis.result_recorded',
      entityType: 'analysis_result',
      entityId: result.id,
      metadata: { verdict: dto.verdict, queueJobId: job.id },
    });

    return { result, alert };
  }

  async listResults(tenantId: string, limit = 50) {
    return this.prisma.analysisResult.findMany({
      where: { tenantId },
      orderBy: { analyzedAt: 'desc' },
      take: limit,
      include: {
        mediaAsset: { select: { externalMediaId: true, mediaType: true, storageKey: true } },
        alerts: true,
      },
    });
  }

  async listAlerts(tenantId: string, limit = 50) {
    return this.prisma.violationAlert.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  private async createViolationAlert(
    tenantId: string,
    licensedProfileId: string,
    result: { id: string; severity: ViolationSeverity | null; summary: string | null },
  ) {
    const severity = result.severity ?? ViolationSeverity.MEDIUM;
    const dedupeKey = `${result.id}:${severity}`;
    const title = 'Violacao de conduta detectada';
    const message = result.summary ?? 'Conteudo nao conforme com as regras da marca.';

    const alert = await this.prisma.violationAlert.upsert({
      where: {
        tenantId_dedupeKey: { tenantId, dedupeKey },
      },
      create: {
        tenantId,
        licensedProfileId,
        analysisResultId: result.id,
        severity,
        title,
        message,
        dedupeKey,
      },
      update: {
        title,
        message,
        deliveryStatus: AlertDeliveryStatus.PENDING,
      },
    });

    await this.deliverAlert(tenantId, alert);
    return alert;
  }

  private async deliverAlert(
    tenantId: string,
    alert: { id: string; title: string; message: string; severity: ViolationSeverity },
  ) {
    const settings = await this.prisma.tenantNotificationSettings.findUnique({
      where: { tenantId },
    });

    if (!settings?.enabled || !settings.webhookUrl) {
      return;
    }

    try {
      await axios.post(
        settings.webhookUrl,
        {
          type: 'violation_alert',
          tenantId,
          alert: {
            id: alert.id,
            title: alert.title,
            message: alert.message,
            severity: alert.severity,
          },
        },
        { timeout: 10_000 },
      );
      await this.prisma.violationAlert.update({
        where: { id: alert.id },
        data: { deliveryStatus: AlertDeliveryStatus.SENT, deliveredAt: new Date() },
      });
    } catch {
      await this.prisma.violationAlert.update({
        where: { id: alert.id },
        data: { deliveryStatus: AlertDeliveryStatus.FAILED },
      });
    }
  }
}
