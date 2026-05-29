import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Tenant } from '@prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';
import {
  RequestTenantContext,
  TENANT_API_KEY_HEADER,
  TENANT_SLUG_HEADER,
} from './tenant-context';

interface ResolveTenantParams {
  jwtPayload?: JwtPayload;
  tenantSlugHeader?: string;
  apiKeyHeader?: string;
}

@Injectable()
export class TenantResolutionService {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(params: ResolveTenantParams): Promise<RequestTenantContext> {
    const jwtTenant = params.jwtPayload?.tenantId
      ? await this.findTenantById(params.jwtPayload.tenantId)
      : null;

    const slugTenant = params.tenantSlugHeader
      ? await this.findTenantBySlug(params.tenantSlugHeader)
      : null;

    const apiKeyTenant = params.apiKeyHeader
      ? await this.findTenantByApiKey(params.apiKeyHeader)
      : null;

    if (jwtTenant && slugTenant && jwtTenant.id !== slugTenant.id) {
      throw new ForbiddenException('Tenant slug does not match authenticated tenant');
    }

    if (jwtTenant && apiKeyTenant && jwtTenant.id !== apiKeyTenant.id) {
      throw new ForbiddenException('API key does not match authenticated tenant');
    }

    if (slugTenant && apiKeyTenant && slugTenant.id !== apiKeyTenant.id) {
      throw new ForbiddenException('Tenant slug does not match API key tenant');
    }

    if (jwtTenant) {
      return { tenant: jwtTenant, source: 'jwt' };
    }
    if (apiKeyTenant) {
      return { tenant: apiKeyTenant, source: 'api-key' };
    }
    if (slugTenant) {
      return { tenant: slugTenant, source: 'tenant-slug' };
    }

    throw new UnauthorizedException(
      'Tenant is required. Provide JWT with tenantId, X-Tenant-Slug, or X-Api-Key',
    );
  }

  async findTenantBySlug(slug: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) {
      throw new UnauthorizedException(`Unknown tenant slug: ${slug}`);
    }
    return tenant;
  }

  private async findTenantById(tenantId: string): Promise<Tenant> {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) {
      throw new UnauthorizedException('Unknown tenant in token');
    }
    return tenant;
  }

  private async findTenantByApiKey(apiKey: string): Promise<Tenant> {
    const record = await this.prisma.tenantApiKey.findUnique({
      where: { apiKey },
      include: { tenant: true },
    });
    if (!record) {
      throw new UnauthorizedException('Invalid API key');
    }
    return record.tenant;
  }
}
