import { Global, Module, Scope } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TenantContextService } from './tenant-context.service';
import { TenantInterceptor } from './tenant.interceptor';
import { TenantResolutionService } from './tenant-resolution.service';

@Global()
@Module({
  providers: [
    TenantContextService,
    TenantResolutionService,
    {
      provide: APP_INTERCEPTOR,
      scope: Scope.REQUEST,
      useClass: TenantInterceptor,
    },
  ],
  exports: [TenantContextService, TenantResolutionService],
})
export class TenantContextModule {}
