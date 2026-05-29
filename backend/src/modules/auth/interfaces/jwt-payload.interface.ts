import { UserRole } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  userId: string;
  email: string;
  role: UserRole;
  tenantId?: string;
  licensedProfileId?: string;
}
