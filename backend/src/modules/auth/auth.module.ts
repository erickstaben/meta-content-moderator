import { Module } from '@nestjs/common';
import { ConsultantsModule } from '../consultants/consultants.module';
import { InstagramModule } from '../instagram/instagram.module';
import { ProfileInvitesModule } from '../profile-invites/profile-invites.module';
import { TenantsModule } from '../tenants/tenants.module';
import { UsersModule } from '../users/users.module';
import { IngestionModule } from '../ingestion/ingestion.module';
import { AuthJwtModule } from './auth-jwt.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RolesGuard } from './guards/roles.guard';

@Module({
  imports: [
    AuthJwtModule,
    InstagramModule,
    ConsultantsModule,
    TenantsModule,
    UsersModule,
    ProfileInvitesModule,
    IngestionModule,
  ],
  providers: [AuthService, RolesGuard],
  controllers: [AuthController],
  exports: [AuthService, AuthJwtModule, RolesGuard],
})
export class AuthModule {}
