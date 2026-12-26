import { Body, Controller, Post } from "@nestjs/common";
import { AuthUser, CurrentUser, Public, Roles } from "../common/roles";
import { AdminLoginDto, VerifyMfaDto } from "./auth.dto";
import { AuthService } from "./auth.service";

@Controller("auth/admin")
export class AdminAuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("login")
  adminLogin(@Body() dto: AdminLoginDto) {
    return this.auth.adminLogin(dto);
  }

  @Roles("ADMIN")
  @Post("mfa/setup")
  setupMfa(@CurrentUser() user: AuthUser) {
    return this.auth.setupAdminMfa(user);
  }

  @Roles("ADMIN")
  @Post("mfa/verify")
  verifyMfa(@CurrentUser() user: AuthUser, @Body() dto: VerifyMfaDto) {
    return this.auth.enableAdminMfa(user, dto);
  }
}
