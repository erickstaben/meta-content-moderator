import { IsBoolean, IsEmail, IsOptional, IsUrl } from 'class-validator';

export class UpdateNotificationSettingsDto {
  @IsOptional()
  @IsUrl({ require_tld: false })
  webhookUrl?: string | null;

  @IsOptional()
  @IsEmail()
  alertEmail?: string | null;

  @IsBoolean()
  enabled!: boolean;
}
