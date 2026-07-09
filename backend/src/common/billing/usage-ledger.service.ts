import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

@Injectable()
export class UsageLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async record(params: {
    tenantId: string;
    resourceType: string;
    quantity?: number;
    unitCostCents?: number;
    referenceId?: string;
    metadata?: Prisma.InputJsonValue;
  }): Promise<void> {
    await this.prisma.usageLedgerEntry.create({
      data: {
        tenantId: params.tenantId,
        resourceType: params.resourceType,
        quantity: params.quantity ?? 1,
        unitCostCents: params.unitCostCents ?? 0,
        referenceId: params.referenceId,
        metadata: params.metadata,
      },
    });
  }

  async getMonthlySummary(tenantId: string) {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const entries = await this.prisma.usageLedgerEntry.groupBy({
      by: ['resourceType'],
      where: { tenantId, recordedAt: { gte: startOfMonth } },
      _sum: { quantity: true, unitCostCents: true },
    });

    const totalCents = entries.reduce((sum, row) => sum + (row._sum.unitCostCents ?? 0), 0);

    return { entries, totalCents, month: startOfMonth.toISOString().slice(0, 7) };
  }
}
