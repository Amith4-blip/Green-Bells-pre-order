import { IsString, Matches } from "class-validator";

export class CreatePartnerDto {
  @IsString() name: string;
  @Matches(/^\+[1-9][0-9]{7,14}$/) phone: string;
}
