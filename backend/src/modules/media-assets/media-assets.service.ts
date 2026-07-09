import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

@Injectable()
export class MediaAssetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async listForTenant(limit = 50) {
    const tenantId = this.tenantContext.getTenantId();
    return this.prisma.mediaAsset.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        analysisResults: {
          orderBy: { analyzedAt: 'desc' },
          take: 1,
          include: { alerts: true },
        },
      },
    });
  }
}
