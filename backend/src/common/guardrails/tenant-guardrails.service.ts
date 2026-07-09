import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { TenantCircuitState } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

@Injectable()
export class TenantGuardrailsService {
  constructor(private readonly prisma: PrismaService) {}

  async assertIngestionAllowed(tenantId: string): Promise<void> {
    const policy = await this.prisma.tenantUsagePolicy.findUnique({
      where: { tenantId },
    });

    if (!policy) {
      return;
    }

    if (policy.circuitState === TenantCircuitState.HARD_LIMIT) {
      throw new HttpException(
        'Tenant circuit breaker is open (hard limit)',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const eventsLastHour = await this.prisma.ingestionEvent.count({
      where: { tenantId, receivedAt: { gte: hourAgo } },
    });

    if (eventsLastHour >= policy.maxIngestionEventsPerHour) {
      if (policy.circuitState === TenantCircuitState.OK) {
        await this.prisma.tenantUsagePolicy.update({
          where: { tenantId },
          data: { circuitState: TenantCircuitState.SOFT_LIMIT },
        });
      }
      throw new HttpException(
        'Ingestion rate limit exceeded for tenant',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const preparingCount = await this.prisma.queueJob.count({
      where: {
        tenantId,
        status: { in: ['RECEIVED', 'PREPARING', 'READY_FOR_ANALYSIS', 'ANALYZING'] },
      },
    });

    if (preparingCount >= policy.maxConcurrentJobs) {
      throw new HttpException(
        'Too many concurrent jobs for tenant',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
