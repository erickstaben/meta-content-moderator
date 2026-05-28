import { IsNotEmpty, IsString } from 'class-validator';

export class DownloadVideoDto {
  @IsString()
  @IsNotEmpty()
  videoId!: string;

  @IsString()
  @IsNotEmpty()
  consultantId!: string;
}
