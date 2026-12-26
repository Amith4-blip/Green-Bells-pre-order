import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min } from "class-validator";

export class CreateProductDto {
  @IsUUID() farmerId: string;
  @IsUUID() categoryId: string;
  @IsString() name: string;
  @IsOptional() @IsString() slug?: string;
  @IsOptional() @IsString() description?: string;
  @IsString() unit: string;
  @IsInt() @Min(100) pricePaise: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) offerPercent?: number;
  @IsInt() @Min(0) stockQty: number;
  @IsOptional() @IsInt() @Min(0) lowStockThreshold?: number;
}

export class UpdateProductDto {
  @IsOptional() @IsUUID() farmerId?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() slug?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() unit?: string;
  @IsOptional() @IsInt() @Min(100) pricePaise?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) offerPercent?: number;
  @IsOptional() @IsInt() @Min(0) stockQty?: number;
  @IsOptional() @IsInt() @Min(0) lowStockThreshold?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class PresignImageDto {
  @IsString() contentType: string;
}

export class AttachImageDto {
  @IsString() s3Key: string;
  @IsString() url: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
}
