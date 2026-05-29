import { Module } from '@nestjs/common';
import { ProfileInvitesModule } from '../profile-invites/profile-invites.module';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { LicensedProfilesController } from './licensed-profiles.controller';
import { LicensedProfilesService } from './licensed-profiles.service';

@Module({
  imports: [AuthJwtModule, ProfileInvitesModule],
  controllers: [LicensedProfilesController],
  providers: [LicensedProfilesService, RolesGuard],
})
export class LicensedProfilesModule {}
