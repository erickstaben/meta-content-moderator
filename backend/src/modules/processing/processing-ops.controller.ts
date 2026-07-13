import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ProcessingOpsService } from './processing-ops.service';

@Controller('api/processing')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class ProcessingOpsController {
  constructor(
    private readonly opsService: ProcessingOpsService,
    private readonly tenantContext: TenantContextService,
  ) {}

  @Get('stats')
  stats() {
    return this.opsService.getStats(this.tenantContext.getTenantId());
  }

  @Get('jobs')
  listJobs(
    @Query('status') status?: string,
    @Query('priorityMin') priorityMin?: string,
    @Query('queueJobId') queueJobId?: string,
    @Query('limit') limit?: string,
  ) {
    return this.opsService.listJobs(this.tenantContext.getTenantId(), {
      status: status ? status.split(',') : undefined,
      priorityMin: priorityMin ? Number(priorityMin) : undefined,
      queueJobId,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('jobs/:engineJobId')
  getJob(@Param('engineJobId') engineJobId: string) {
    return this.opsService.getJob(this.tenantContext.getTenantId(), engineJobId);
  }

  @Patch('jobs/:engineJobId')
  updateJob(
    @Param('engineJobId') engineJobId: string,
    @Body() body: { priority?: number; deadline?: string | null },
  ) {
    return this.opsService.updateJob(this.tenantContext.getTenantId(), engineJobId, body);
  }

  @Post('jobs/:engineJobId/cancel')
  cancelJob(@Param('engineJobId') engineJobId: string) {
    return this.opsService.cancelJob(this.tenantContext.getTenantId(), engineJobId);
  }
}
