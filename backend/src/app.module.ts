import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { envSchema } from './config/env.validation';
import { AuditModule } from './common/audit/audit.module';
import { BillingModule } from './common/billing/billing.module';
import { TenantGuardrailsModule } from './common/guardrails/tenant-guardrails.module';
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
import { AdminModule } from './modules/admin/admin.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { AnalysisModule } from './modules/analysis/analysis.module';
import { BillingApiModule } from './modules/billing/billing.module';
import { MediaAssetsModule } from './modules/media-assets/media-assets.module';
import { RulesModule } from './modules/rules/rules.module';
import { SettingsModule } from './modules/settings/settings.module';
import { ProcessingModule } from './modules/processing/processing.module';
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
    TenantGuardrailsModule,
    AuditModule,
    BillingModule,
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
    AnalysisModule,
    AlertsModule,
    RulesModule,
    MediaAssetsModule,
    BillingApiModule,
    AdminModule,
    SettingsModule,
    ProcessingModule,
    AuthModule,
    VideosModule,
  ],
})
export class AppModule {}
