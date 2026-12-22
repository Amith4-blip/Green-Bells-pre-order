import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";

export type UserRole = "CUSTOMER" | "DELIVERY_PARTNER" | "ADMIN";

export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  phone: string | null;
  email: string | null;
}

export const IS_PUBLIC_KEY = "isPublic";
export const ROLES_KEY = "roles";

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest();
    return req.user as AuthUser;
  },
);
