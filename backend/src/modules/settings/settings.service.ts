import { Injectable } from '@nestjs/common';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { UpdateNotificationSettingsDto } from './dto/update-notification-settings.dto';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async getNotifications() {
    const tenantId = this.tenantContext.getTenantId();
    const tenant = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { id: true, slug: true, name: true },
    });

    const settings = await this.prisma.tenantNotificationSettings.findUnique({
      where: { tenantId },
    });

    return {
      tenant,
      notifications: settings ?? {
        tenantId,
        webhookUrl: null,
        alertEmail: null,
        enabled: true,
      },
    };
  }

  async updateNotifications(dto: UpdateNotificationSettingsDto) {
    const tenantId = this.tenantContext.getTenantId();

    return this.prisma.tenantNotificationSettings.upsert({
      where: { tenantId },
      create: {
        tenantId,
        webhookUrl: dto.webhookUrl ?? null,
        alertEmail: dto.alertEmail ?? null,
        enabled: dto.enabled,
      },
      update: {
        webhookUrl: dto.webhookUrl ?? null,
        alertEmail: dto.alertEmail ?? null,
        enabled: dto.enabled,
      },
    });
  }
}
