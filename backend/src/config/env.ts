import "dotenv/config";

export interface AppConfig {
  nodeEnv: string;
  port: number;
  corsOrigins: string[];
  databaseUrl: string;
  redisUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  otpHmacSecret: string;
  mfaEncryptionKeyHex: string;
  freeDeliveryThresholdPaise: number;
  deliveryFeePaise: number;
  awsRegion: string;
  awsS3Bucket: string;
  cdnBaseUrl: string;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  razorpayWebhookSecret: string;
  firebaseServiceAccountJson: string;
  smsProvider: "console" | "msg91" | "twilio";
  msg91AuthKey: string;
  msg91TemplateId: string;
  twilioAccountSid: string;
  twilioAuthToken: string;
  twilioFromNumber: string;
}

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function loadConfig(): AppConfig {
  return {
    nodeEnv: process.env.NODE_ENV ?? "development",
    port: Number(process.env.PORT ?? 4000),
    corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:5173")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    databaseUrl: required("DATABASE_URL"),
    redisUrl: required("REDIS_URL", "redis://localhost:6379"),
    jwtSecret: required("JWT_SECRET"),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
    otpHmacSecret: required("OTP_HMAC_SECRET"),
    mfaEncryptionKeyHex: process.env.MFA_ENCRYPTION_KEY ?? "",
    freeDeliveryThresholdPaise: Number(process.env.FREE_DELIVERY_THRESHOLD_PAISE ?? 49900),
    deliveryFeePaise: Number(process.env.DELIVERY_FEE_PAISE ?? 3900),
    awsRegion: process.env.AWS_REGION ?? "ap-south-1",
    awsS3Bucket: process.env.AWS_S3_BUCKET ?? "",
    cdnBaseUrl: (process.env.CDN_BASE_URL ?? "").replace(/\/+$/, ""),
    razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? "",
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? "",
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? "",
    firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? "",
    smsProvider: (process.env.SMS_PROVIDER ?? "console").toLowerCase() as
      | "console"
      | "msg91"
      | "twilio",
    msg91AuthKey: process.env.MSG91_AUTH_KEY ?? "",
    msg91TemplateId: process.env.MSG91_TEMPLATE_ID ?? "",
    twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
    twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ?? "",
    twilioFromNumber: process.env.TWILIO_FROM_NUMBER ?? "",
  };
}
