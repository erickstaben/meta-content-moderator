import { Controller, Get, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AnalysisService } from '../analysis/analysis.service';

@Controller('api/alerts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class AlertsController {
  constructor(
    private readonly analysisService: AnalysisService,
    private readonly tenantContextService: TenantContextService,
  ) {}

  @Get()
  list() {
    return this.analysisService.listAlerts(this.tenantContextService.getTenantId());
  }
}
