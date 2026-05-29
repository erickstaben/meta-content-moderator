import { Injectable, Scope, UnauthorizedException } from '@nestjs/common';
import { Tenant } from '@prisma/client';
import { RequestTenantContext } from './tenant-context';

@Injectable({ scope: Scope.REQUEST })
export class TenantContextService {
  private context?: RequestTenantContext;

  setContext(context: RequestTenantContext): void {
    this.context = context;
  }

  getTenant(): Tenant {
    if (!this.context) {
      throw new UnauthorizedException('Tenant context is not resolved for this request');
    }
    return this.context.tenant;
  }

  getTenantId(): string {
    return this.getTenant().id;
  }

  getContext(): RequestTenantContext | undefined {
    return this.context;
  }
}
