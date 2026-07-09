import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsOptional, IsString, MinLength, ValidateNested } from 'class-validator';
import { ViolationSeverity } from '@prisma/client';

class RuleItemDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(1)
  description!: string;

  @IsOptional()
  @IsEnum(ViolationSeverity)
  severity?: ViolationSeverity;
}

export class CreateRuleSetDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RuleItemDto)
  rules!: RuleItemDto[];
}
