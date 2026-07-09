import { IsOptional, IsUUID } from 'class-validator';

export class TriggerSyncDto {
  @IsOptional()
  @IsUUID()
  licensedProfileId?: string;
}
