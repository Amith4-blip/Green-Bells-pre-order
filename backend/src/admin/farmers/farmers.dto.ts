import { IsBoolean, IsOptional, IsString, Matches } from "class-validator";

export class CreateFarmerDto {
  @IsString() name: string;
  @IsString() farmName: string;
  @IsString() village: string;
  @IsOptional() @IsString() district?: string;
  @IsOptional() @IsString() state?: string;
  @Matches(/^\+[1-9][0-9]{7,14}$/) phone: string;
  @IsOptional() @IsString() bio?: string;
  @IsOptional() @IsString() photoUrl?: string;
}

export class UpdateFarmerDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() farmName?: string;
  @IsOptional() @IsString() village?: string;
  @IsOptional() @IsString() district?: string;
  @IsOptional() @IsString() state?: string;
  @IsOptional() @Matches(/^\+[1-9][0-9]{7,14}$/) phone?: string;
  @IsOptional() @IsString() bio?: string;
  @IsOptional() @IsString() photoUrl?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
