import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { envSchema } from './config/env.validation';
import { TenantContextModule } from './common/tenant/tenant.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { QueueModule } from './infrastructure/queue/queue.module';
import { StorageModule } from './infrastructure/storage/storage.module';
import { AuthModule } from './modules/auth/auth.module';
import { ConsultantsModule } from './modules/consultants/consultants.module';
import { IngestionModule } from './modules/ingestion/ingestion.module';
import { LicensedProfilesModule } from './modules/licensed-profiles/licensed-profiles.module';
import { ProfileInvitesModule } from './modules/profile-invites/profile-invites.module';
import { UsersModule } from './modules/users/users.module';
import { HealthModule } from './modules/health/health.module';
import { InstagramModule } from './modules/instagram/instagram.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { VideosModule } from './modules/videos/videos.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      validate: (env) => envSchema.parse(env),
    }),
    PrismaModule,
    TenantContextModule,
    QueueModule,
    StorageModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: (configService.get<string>('JWT_EXPIRES_IN') ??
            '1d') as any,
        },
      }),
    }),
    TenantsModule,
    HealthModule,
    InstagramModule,
    UsersModule,
    ProfileInvitesModule,
    ConsultantsModule,
    LicensedProfilesModule,
    IngestionModule,
    AuthModule,
    VideosModule,
  ],
})
export class AppModule {}
