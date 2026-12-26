import { IsInt, IsOptional, IsString, Matches, Min } from "class-validator";

export class CompleteDeliveryDto {
  @Matches(/^[0-9]{4}$/, { message: "Customer delivery OTP must be 4 digits" })
  otp: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  cashCollectedPaise?: number;
}

export class FailDeliveryDto {
  @IsString()
  reason: string;
}
