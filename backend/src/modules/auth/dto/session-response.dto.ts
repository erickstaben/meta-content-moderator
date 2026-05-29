import { UserRole } from '@prisma/client';

export class SessionResponseDto {
  userId!: string;
  email!: string;
  name!: string | null;
  role!: UserRole;
  tenantId!: string | null;
  tenantSlug!: string | null;
  /** @deprecated Only relevant for legacy flows; platform admins never need Instagram OAuth as login. */
  needsInstagramAuth?: boolean;
}
