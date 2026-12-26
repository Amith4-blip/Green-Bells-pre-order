import { IsEmail, IsIn, IsOptional, IsString, Matches, MinLength } from "class-validator";

export const PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;

export class RequestOtpDto {
  @Matches(PHONE_REGEX, { message: "Phone must be in E.164 format, e.g. +919876543210" })
  phone: string;

  @IsIn(["CUSTOMER", "DELIVERY_PARTNER"])
  role: "CUSTOMER" | "DELIVERY_PARTNER";
}

export class VerifyOtpDto {
  @Matches(PHONE_REGEX)
  phone: string;

  @IsIn(["CUSTOMER", "DELIVERY_PARTNER"])
  role: "CUSTOMER" | "DELIVERY_PARTNER";

  @Matches(/^[0-9]{6}$/, { message: "OTP must be 6 digits" })
  otp: string;

  @IsOptional()
  @IsString()
  name?: string;
}

export class AdminLoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsOptional()
  @Matches(/^[0-9]{6}$/)
  totpCode?: string;
}

export class VerifyMfaDto {
  @Matches(/^[0-9]{6}$/)
  totpCode: string;
}

export class DeviceTokenDto {
  @IsString()
  fcmToken: string;

  @IsIn(["ANDROID", "IOS", "WEB"])
  platform: "ANDROID" | "IOS" | "WEB";
}
