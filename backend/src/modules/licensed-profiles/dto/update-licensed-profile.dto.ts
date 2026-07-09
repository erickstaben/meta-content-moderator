import { IsBoolean } from 'class-validator';

export class UpdateLicensedProfileDto {
  @IsBoolean()
  disabled!: boolean;
}
