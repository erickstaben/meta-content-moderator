import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlatformOverview() {
    const [tenants, users, profiles, events, jobs, alerts] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.user.count(),
      this.prisma.licensedProfile.count(),
      this.prisma.ingestionEvent.count(),
      this.prisma.queueJob.count(),
      this.prisma.violationAlert.count({ where: { deliveryStatus: 'PENDING' } }),
    ]);

    const tenantsList = await this.prisma.tenant.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        usagePolicy: { select: { circuitState: true } },
        _count: {
          select: {
            licensedProfiles: true,
            ingestionEvents: true,
            queueJobs: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    return {
      totals: { tenants, users, profiles, events, jobs, pendingAlerts: alerts },
      tenants: tenantsList,
    };
  }
}
