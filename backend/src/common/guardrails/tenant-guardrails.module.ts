import { Global, Module } from '@nestjs/common';
import { TenantGuardrailsService } from './tenant-guardrails.service';

@Global()
@Module({
  providers: [TenantGuardrailsService],
  exports: [TenantGuardrailsService],
})
export class TenantGuardrailsModule {}
