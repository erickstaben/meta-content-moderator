import {
  BadRequestException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProfileInviteStatus } from '@prisma/client';

type InviteWithRelations = Prisma.ProfileInviteGetPayload<{
  include: { licensedProfile: true; tenant: true };
}>;
import { randomBytes } from 'crypto';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const INVITE_TTL_DAYS = 14;

@Injectable()
export class ProfileInvitesService {
  constructor(private readonly prisma: PrismaService) {}

  async createInvite(params: {
    tenantId: string;
    licensedProfileId: string;
    createdByUserId: string;
    inviteeEmail?: string;
  }) {
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

    return this.prisma.profileInvite.create({
      data: {
        tenantId: params.tenantId,
        licensedProfileId: params.licensedProfileId,
        createdByUserId: params.createdByUserId,
        inviteeEmail: params.inviteeEmail,
        token,
        expiresAt,
        status: ProfileInviteStatus.PENDING,
      },
    });
  }

  async findPendingByToken(token: string): Promise<InviteWithRelations> {
    const invite = await this.prisma.profileInvite.findUnique({
      where: { token },
      include: {
        licensedProfile: true,
        tenant: true,
      },
    });

    if (!invite) {
      throw new NotFoundException('Invite not found');
    }

    if (invite.status === ProfileInviteStatus.COMPLETED) {
      throw new BadRequestException('This invite has already been used');
    }

    if (invite.status === ProfileInviteStatus.EXPIRED || invite.expiresAt < new Date()) {
      await this.prisma.profileInvite.update({
        where: { id: invite.id },
        data: { status: ProfileInviteStatus.EXPIRED },
      });
      throw new GoneException('This invite has expired');
    }

    return invite;
  }

  async markCompleted(inviteId: string): Promise<void> {
    await this.prisma.profileInvite.update({
      where: { id: inviteId },
      data: {
        status: ProfileInviteStatus.COMPLETED,
        completedAt: new Date(),
      },
    });
  }

  buildInviteUrl(token: string, frontendUrl: string): string {
    return new URL(`/connect?invite=${token}`, frontendUrl).toString();
  }
}
