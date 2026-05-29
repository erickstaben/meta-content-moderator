import { Controller, Get, Param } from '@nestjs/common';
import { ProfileInvitesService } from './profile-invites.service';

@Controller('api/invites')
export class ProfileInvitesController {
  constructor(private readonly profileInvitesService: ProfileInvitesService) {}

  /** Public preview for the third-party connect page (no auth). */
  @Get(':token')
  async preview(@Param('token') token: string) {
    const invite = await this.profileInvitesService.findPendingByToken(token);
    return {
      tenantName: invite.tenant.name,
      tenantSlug: invite.tenant.slug,
      profileDisplayName: invite.licensedProfile.displayName,
      inviteeEmail: invite.inviteeEmail,
      expiresAt: invite.expiresAt,
    };
  }
}
