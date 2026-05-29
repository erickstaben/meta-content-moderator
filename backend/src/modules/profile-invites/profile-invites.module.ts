import { Module } from '@nestjs/common';
import { ProfileInvitesController } from './profile-invites.controller';
import { ProfileInvitesService } from './profile-invites.service';

@Module({
  controllers: [ProfileInvitesController],
  providers: [ProfileInvitesService],
  exports: [ProfileInvitesService],
})
export class ProfileInvitesModule {}
