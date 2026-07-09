import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AnalysisService } from './analysis.service';
import { AnalyzerApiKeyGuard } from './guards/analyzer-api-key.guard';
import { RecordAnalysisResultDto } from './dto/record-analysis-result.dto';

@Controller('api/analysis')
export class AnalysisController {
  constructor(
    private readonly analysisService: AnalysisService,
    private readonly tenantContextService: TenantContextService,
  ) {}

  @Post('results')
  @UseGuards(AnalyzerApiKeyGuard)
  recordResult(@Body() dto: RecordAnalysisResultDto) {
    const tenantId = this.tenantContextService.getTenantId();
    return this.analysisService.recordResult(tenantId, dto);
  }

  @Get('results')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
  listResults() {
    return this.analysisService.listResults(this.tenantContextService.getTenantId());
  }
}
