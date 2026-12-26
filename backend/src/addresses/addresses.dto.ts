import { IsBoolean, IsOptional, IsString, Matches } from "class-validator";

export class UpsertAddressDto {
  @IsOptional() @IsString() label?: string;
  @IsString() recipientName: string;
  @Matches(/^\+[1-9][0-9]{7,14}$/) recipientPhone: string;
  @IsString() line1: string;
  @IsOptional() @IsString() line2?: string;
  @IsOptional() @IsString() landmark?: string;
  @IsString() city: string;
  @IsString() state: string;
  @Matches(/^[1-9][0-9]{5}$/, { message: "Pincode must be a valid 6-digit Indian pincode" }) pincode: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}
