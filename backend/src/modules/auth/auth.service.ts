import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConsultantsService } from '../consultants/consultants.service';
import { InstagramService } from '../instagram/instagram.service';
import { TenantsService } from '../tenants/tenants.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly instagramService: InstagramService,
    private readonly consultantsService: ConsultantsService,
    private readonly jwtService: JwtService,
    private readonly tenantsService: TenantsService,
  ) {}

  async handleInstagramCallback(code: string, tenantSlug?: string) {
    const tenant = await this.tenantsService.resolveTenantForAuth(tenantSlug);
    const tokenData = await this.instagramService.exchangeCodeForToken(code);
    const username = await this.resolveInstagramUsername(
      tokenData.access_token,
      tokenData.user_id,
    );
    const consultant = await this.consultantsService.upsertFromInstagram(
      {
        instagramUserId: tokenData.user_id,
        instagramUsername: username,
        accessToken: tokenData.access_token,
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      },
      tenant.id,
    );

    const accessToken = await this.jwtService.signAsync({
      sub: consultant.id,
      consultantId: consultant.id,
      tenantId: tenant.id,
      instagramUserId: consultant.instagram_user_id,
      username: consultant.instagram_username,
    });

    return {
      accessToken,
      consultantId: consultant.id,
      username: consultant.instagram_username,
      tenantSlug: tenant.slug,
    };
  }

  private async resolveInstagramUsername(
    accessToken: string,
    userId: string,
  ): Promise<string> {
    try {
      const userInfo = await this.instagramService.getUserInfo(accessToken);
      return userInfo.username;
    } catch {
      return `ig_${userId}`;
    }
  }
}
