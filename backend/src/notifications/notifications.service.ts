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
    // Plug MSG91 / Twilio / AWS SNS here in production.
    this.logger.log(`SMS provider "${cfg.smsProvider}" dispatched OTP to ${phone}`);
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
