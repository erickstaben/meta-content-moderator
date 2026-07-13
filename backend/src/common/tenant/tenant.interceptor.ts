import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  Scope,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';
import {
  TENANT_API_KEY_HEADER,
  TENANT_SLUG_HEADER,
} from './tenant-context';
import { TenantContextService } from './tenant-context.service';
import { TenantResolutionService } from './tenant-resolution.service';

/** Must be REQUEST-scoped: TenantContextService is per-request. */
@Injectable({ scope: Scope.REQUEST })
export class TenantInterceptor implements NestInterceptor {
  constructor(
    private readonly tenantContextService: TenantContextService,
    private readonly tenantResolutionService: TenantResolutionService,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<{
      path?: string;
      url?: string;
      user?: JwtPayload;
      headers: Record<string, string | string[] | undefined>;
    }>();

    if (this.shouldSkipTenantResolution(request)) {
      return next.handle();
    }

    const tenantSlugHeader = this.readHeader(request.headers, TENANT_SLUG_HEADER);
    const apiKeyHeader = this.readHeader(request.headers, TENANT_API_KEY_HEADER);

    const resolved = await this.tenantResolutionService.resolve({
      jwtPayload: request.user,
      tenantSlugHeader,
      apiKeyHeader,
    });

    this.tenantContextService.setContext(resolved);
    return next.handle();
  }

  private shouldSkipTenantResolution(request: {
    path?: string;
    url?: string;
  }): boolean {
    const path = (request.path ?? request.url?.split('?')[0] ?? '').toLowerCase();
    return (
      path === '/health' ||
      path.startsWith('/auth/') ||
      path.startsWith('/api/docs') ||
      path.startsWith('/api/invites/') ||
      path.startsWith('/webhooks/') ||
      path.startsWith('/api/v1/processing/callbacks')
    );
  }

  private readHeader(
    headers: Record<string, string | string[] | undefined>,
    name: string,
  ): string | undefined {
    const value = headers[name];
    if (Array.isArray(value)) {
      return value[0];
    }
    return value;
  }
}
