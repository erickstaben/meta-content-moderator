import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { IngestionService } from './ingestion.service';

@Controller('api/ingestion')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class IngestionController {
  constructor(
    private readonly ingestionService: IngestionService,
    private readonly tenantContextService: TenantContextService,
  ) {}

  @Get('events')
  listEvents() {
    const tenantId = this.tenantContextService.getTenantId();
    return this.ingestionService.listEventsForTenant(tenantId);
  }

  @Post('sync')
  triggerSync() {
    return this.ingestionService.syncAllActiveConnections();
  }
}
