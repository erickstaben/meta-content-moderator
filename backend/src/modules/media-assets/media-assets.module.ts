import { Module } from '@nestjs/common';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { MediaAssetsController } from './media-assets.controller';
import { MediaAssetsService } from './media-assets.service';

@Module({
  imports: [AuthJwtModule],
  controllers: [MediaAssetsController],
  providers: [MediaAssetsService, RolesGuard],
})
export class MediaAssetsModule {}
