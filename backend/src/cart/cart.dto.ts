import { IsInt, IsUUID, Max, Min } from "class-validator";

export class PutCartItemDto {
  @IsUUID() productId: string;
  @IsInt() @Min(0) @Max(99) quantity: number; // 0 removes the item
}
