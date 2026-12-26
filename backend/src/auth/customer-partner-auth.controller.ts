import { Body, Controller, Post } from "@nestjs/common";
import { AuthUser, CurrentUser, Public } from "../common/roles";
import { DeviceTokenDto, RequestOtpDto, VerifyOtpDto } from "./auth.dto";
import { AuthService } from "./auth.service";

@Controller("auth")
export class CustomerPartnerAuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("otp")
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.auth.requestOtp(dto);
  }

  @Public()
  @Post("verify")
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto);
  }

  @Post("device-token")
  registerDeviceToken(@CurrentUser() user: AuthUser, @Body() dto: DeviceTokenDto) {
    return this.auth.registerDeviceToken(user, dto);
  }
}
