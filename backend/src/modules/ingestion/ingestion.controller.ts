import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { TriggerSyncDto } from './dto/trigger-sync.dto';
import { UserRole } from '@prisma/client';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { IngestionOpsService } from './ingestion-ops.service';
import { IngestionService } from './ingestion.service';

@Controller('api/ingestion')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class IngestionController {
  constructor(
    private readonly ingestionService: IngestionService,
    private readonly ingestionOpsService: IngestionOpsService,
    private readonly tenantContextService: TenantContextService,
  ) {}

  @Get('events')
  listEvents() {
    const tenantId = this.tenantContextService.getTenantId();
    return this.ingestionService.listEventsForTenant(tenantId);
  }

  @Post('sync')
  triggerSync(@Body() dto: TriggerSyncDto) {
    return this.ingestionService.syncAllActiveConnections(dto.licensedProfileId);
  }

  @Get('stats')
  stats() {
    return this.ingestionOpsService.getStats(this.tenantContextService.getTenantId());
  }

  @Get('jobs')
  jobs() {
    return this.ingestionOpsService.listJobs(this.tenantContextService.getTenantId());
  }

  @Post('jobs/:id/retry')
  retryJob(@Param('id') id: string) {
    return this.ingestionOpsService.retryJob(this.tenantContextService.getTenantId(), id);
  }

  @Post('reprocess-stuck')
  reprocessStuck() {
    return this.ingestionOpsService.reprocessStuckEvents(
      this.tenantContextService.getTenantId(),
    );
  }
}
