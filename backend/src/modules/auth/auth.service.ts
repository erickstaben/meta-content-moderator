import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import { ConsultantsService } from '../consultants/consultants.service';
import { IngestionService } from '../ingestion/ingestion.service';
import { InstagramService } from '../instagram/instagram.service';
import { ProfileInvitesService } from '../profile-invites/profile-invites.service';
import { TenantsService } from '../tenants/tenants.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { SessionResponseDto } from './dto/session-response.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    private readonly instagramService: InstagramService,
    private readonly consultantsService: ConsultantsService,
    private readonly ingestionService: IngestionService,
    private readonly jwtService: JwtService,
    private readonly tenantsService: TenantsService,
    private readonly usersService: UsersService,
    private readonly profileInvitesService: ProfileInvitesService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.usersService.validateCredentials(dto.email, dto.password);

    if (!this.usersService.isPlatformAdmin(user.role)) {
      throw new UnauthorizedException(
        'Instagram users cannot log in here. Use the invite link from your brand.',
      );
    }

    const accessToken = await this.signPlatformToken(user);

    let tenantSlug: string | null = null;
    if (user.tenantId) {
      const tenant = await this.tenantsService.findByIdOrThrow(user.tenantId);
      tenantSlug = tenant.slug;
    }

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
        tenantSlug,
      },
    };
  }

  async getSession(jwt: JwtPayload): Promise<SessionResponseDto> {
    const user = await this.usersService.findByIdOrThrow(jwt.userId);

    let tenantSlug: string | null = null;
    if (user.tenantId) {
      const tenant = await this.tenantsService.findByIdOrThrow(user.tenantId);
      tenantSlug = tenant.slug;
    }

    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId,
      tenantSlug,
      needsInstagramAuth: false,
    };
  }

  /** Third-party Instagram authorization via invite (not platform login). */
  async handleInstagramInviteCallback(code: string, inviteToken: string) {
    if (!inviteToken?.trim()) {
      throw new BadRequestException('Invite token is required (OAuth state parameter)');
    }

    const invite = await this.profileInvitesService.findPendingByToken(inviteToken);
    const tokenData = await this.instagramService.exchangeCodeForToken(code);
    const longLived = await this.instagramService.exchangeLongLivedToken(
      tokenData.access_token,
    );
    const username = await this.resolveInstagramUsername(
      longLived.access_token,
      tokenData.user_id,
    );

    await this.consultantsService.connectInstagramToProfile(
      invite.licensedProfileId,
      invite.tenantId,
      {
        instagramUserId: tokenData.user_id,
        instagramUsername: username,
        accessToken: longLived.access_token,
        expiresAt: new Date(Date.now() + longLived.expires_in * 1000),
      },
    );

    await this.profileInvitesService.markCompleted(invite.id);

    await this.ingestionService.bootstrapConnection(
      invite.tenantId,
      invite.licensedProfileId,
    );

    return {
      tenantSlug: invite.tenant.slug,
      tenantName: invite.tenant.name,
      profileDisplayName: invite.licensedProfile.displayName ?? username,
      instagramUsername: username,
    };
  }

  private async signPlatformToken(user: {
    id: string;
    email: string;
    role: UserRole;
    tenantId: string | null;
    licensedProfileId: string | null;
  }): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId ?? undefined,
      licensedProfileId: user.licensedProfileId ?? undefined,
    };

    return this.jwtService.signAsync(payload);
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
