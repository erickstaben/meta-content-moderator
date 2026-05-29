import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateLicensedProfileDto {
  @IsString()
  @MinLength(1)
  displayName!: string;

  @IsOptional()
  @IsEmail()
  inviteeEmail?: string;
}
