import { Module } from '@nestjs/common';
import { InstagramRateLimitService } from './instagram-rate-limit.service';
import { InstagramService } from './instagram.service';

@Module({
  providers: [InstagramService, InstagramRateLimitService],
  exports: [InstagramService, InstagramRateLimitService],
})
export class InstagramModule {}
