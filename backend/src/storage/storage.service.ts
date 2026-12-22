import { Global, Injectable, Module, ServiceUnavailableException } from "@nestjs/common";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import crypto from "node:crypto";
import { loadConfig } from "../config/env";

@Injectable()
export class StorageService {
  private readonly cfg = loadConfig();
  private readonly s3: S3Client | null;

  constructor() {
    this.s3 =
      this.cfg.awsS3Bucket && this.cfg.awsRegion
        ? new S3Client({
            region: this.cfg.awsRegion,
            credentials:
              process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
                ? {
                    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
                  }
                : undefined,
          })
        : null;
  }

  async createProductImageUploadUrl(productId: string, contentType: string) {
    const allowed: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    const ext = allowed[contentType];
    if (!ext) {
      throw new ServiceUnavailableException("Only jpeg, png, and webp images are supported");
    }
    if (!this.s3 || !this.cfg.awsS3Bucket) {
      throw new ServiceUnavailableException("S3 storage is not configured");
    }

    const s3Key = `products/${productId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const cmd = new PutObjectCommand({
      Bucket: this.cfg.awsS3Bucket,
      Key: s3Key,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    });
    const uploadUrl = await getSignedUrl(this.s3, cmd, { expiresIn: 300 });
    const publicBase =
      this.cfg.cdnBaseUrl ||
      `https://${this.cfg.awsS3Bucket}.s3.${this.cfg.awsRegion}.amazonaws.com`;

    return {
      s3Key,
      uploadUrl,
      publicUrl: `${publicBase}/${s3Key}`,
      expiresInSeconds: 300,
    };
  }
}

@Global()
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
