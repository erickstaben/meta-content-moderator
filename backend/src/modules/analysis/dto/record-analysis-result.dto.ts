import { AnalysisVerdict, ViolationSeverity } from '@prisma/client';
import { IsEnum, IsObject, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class RecordAnalysisResultDto {
  @IsUUID()
  queueJobId!: string;

  @IsUUID()
  mediaAssetId!: string;

  @IsEnum(AnalysisVerdict)
  verdict!: AnalysisVerdict;

  @IsOptional()
  @IsEnum(ViolationSeverity)
  severity?: ViolationSeverity;

  @IsOptional()
  @IsString()
  @MinLength(1)
  summary?: string;

  @IsOptional()
  @IsObject()
  evidence?: Record<string, unknown>;
}
