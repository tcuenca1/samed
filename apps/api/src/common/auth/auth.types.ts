import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'samed_roles';
export const IS_PUBLIC_KEY = 'samed_is_public';
export const REQUIRE_MFA_KEY = 'samed_require_mfa';

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const RequireMfa = () => SetMetadata(REQUIRE_MFA_KEY, true);

export interface AuthenticatedUser {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  tokenId: string;
  mfaEnabled: boolean;
  mfaVerifiedAt: Date | null;
}

export interface RequestWithUser {
  user?: AuthenticatedUser;
  headers: Record<string, string | string[] | undefined>;
  method?: string;
  originalUrl?: string;
  url?: string;
}
