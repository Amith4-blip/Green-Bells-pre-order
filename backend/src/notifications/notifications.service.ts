import { Global, Injectable, Logger, Module } from "@nestjs/common";
import * as admin from "firebase-admin";
import { DatabaseService } from "../database/database.service";
import { loadConfig } from "../config/env";

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly firebaseReady: boolean;

  constructor(private readonly db: DatabaseService) {
    const cfg = loadConfig();
    if (cfg.firebaseServiceAccountJson) {
      try {
        if (admin.apps.length === 0) {
          admin.initializeApp({
            credential: admin.credential.cert(JSON.parse(cfg.firebaseServiceAccountJson)),
          });
        }
        this.firebaseReady = true;
      } catch (err) {
        this.logger.warn(`Firebase init skipped: ${(err as Error).message}`);
        this.firebaseReady = false;
      }
    } else {
      this.firebaseReady = false;
    }
  }

  async sendSmsOtp(phone: string, otp: string): Promise<void> {
    const cfg = loadConfig();
    if (cfg.smsProvider === "console") {
      this.logger.log(`[DEV SMS] OTP for ${phone}: ${otp}`);
      return;
    }

    if (cfg.smsProvider === "msg91") {
      if (!cfg.msg91AuthKey || !cfg.msg91TemplateId) {
        throw new Error("MSG91_AUTH_KEY and MSG91_TEMPLATE_ID are required when SMS_PROVIDER=msg91");
      }
      const mobileDigits = phone.replace(/^\+/, "");
      const res = await fetch("https://control.msg91.com/api/v5/flow/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authkey: cfg.msg91AuthKey,
        },
        body: JSON.stringify({
          template_id: cfg.msg91TemplateId,
          short_url: "0",
          recipients: [{ mobiles: mobileDigits, otp }],
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`MSG91 SMS failed (${res.status}): ${text}`);
      }
      this.logger.log(`MSG91 OTP dispatched to ${phone}`);
      return;
    }

    if (cfg.smsProvider === "twilio") {
      if (!cfg.twilioAccountSid || !cfg.twilioAuthToken || !cfg.twilioFromNumber) {
        throw new Error(
          "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER are required when SMS_PROVIDER=twilio",
        );
      }
      const auth = Buffer.from(`${cfg.twilioAccountSid}:${cfg.twilioAuthToken}`).toString("base64");
      const url = `https://api.twilio.com/2010-04-01/Accounts/${cfg.twilioAccountSid}/Messages.json`;
      const body = new URLSearchParams({
        From: cfg.twilioFromNumber,
        To: phone,
        Body: `Your Green Bells verification code is ${otp}. It expires in 5 minutes.`,
      });
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Twilio SMS failed (${res.status}): ${text}`);
      }
      this.logger.log(`Twilio OTP dispatched to ${phone}`);
      return;
    }

    throw new Error(`Unsupported SMS_PROVIDER: ${String(cfg.smsProvider)}`);
  }

  async notifyUserOrderEvent(params: {
    userId: string;
    orderId: string;
    eventType: string;
    title: string;
    body: string;
  }): Promise<void> {
    const tokensRes = await this.db.query<{ fcm_token: string }>(
      `SELECT fcm_token FROM device_tokens WHERE user_id = $1`,
      [params.userId],
    );
    const tokens = tokensRes.rows.map((r) => r.fcm_token);

    if (!this.firebaseReady || tokens.length === 0) {
      await this.db.query(
        `INSERT INTO notifications (user_id, order_id, channel, event_type, title, body, status, sent_at)
         VALUES ($1, $2, 'FCM_PUSH', $3, $4, $5, 'QUEUED', NULL)`,
        [params.userId, params.orderId, params.eventType, params.title, params.body],
      );
      return;
    }

    try {
      const resp = await admin.messaging().sendEachForMulticast({
        tokens,
        notification: { title: params.title, body: params.body },
        data: { orderId: params.orderId, eventType: params.eventType },
      });
      await this.db.query(
        `INSERT INTO notifications (user_id, order_id, channel, event_type, title, body, status, provider_ref, sent_at)
         VALUES ($1, $2, 'FCM_PUSH', $3, $4, $5, 'SENT', $6, NOW())`,
        [
          params.userId,
          params.orderId,
          params.eventType,
          params.title,
          params.body,
          `ok:${resp.successCount}/fail:${resp.failureCount}`,
        ],
      );
    } catch (err) {
      await this.db.query(
        `INSERT INTO notifications (user_id, order_id, channel, event_type, title, body, status, error_message)
         VALUES ($1, $2, 'FCM_PUSH', $3, $4, $5, 'FAILED', $6)`,
        [
          params.userId,
          params.orderId,
          params.eventType,
          params.title,
          params.body,
          (err as Error).message,
        ],
      );
    }
  }
}

@Global()
@Module({
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
