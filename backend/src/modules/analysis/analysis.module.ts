import { Module } from '@nestjs/common';
import { AnalysisController } from './analysis.controller';
import { AnalysisService } from './analysis.service';
import { AnalyzerApiKeyGuard } from './guards/analyzer-api-key.guard';

@Module({
  controllers: [AnalysisController],
  providers: [AnalysisService, AnalyzerApiKeyGuard],
  exports: [AnalysisService],
})
export class AnalysisModule {}
