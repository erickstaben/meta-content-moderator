import { Controller, Get, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { UsageLedgerService } from '../../common/billing/usage-ledger.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@Controller('api/billing')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class BillingController {
  constructor(
    private readonly usageLedger: UsageLedgerService,
    private readonly tenantContext: TenantContextService,
  ) {}

  @Get('usage')
  usage() {
    return this.usageLedger.getMonthlySummary(this.tenantContext.getTenantId());
  }
}
