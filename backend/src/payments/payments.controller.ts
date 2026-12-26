import { Controller, Headers, Param, Post, Req } from "@nestjs/common";
import { Request } from "express";
import { AuthUser, CurrentUser, Public, Roles } from "../common/roles";
import { PaymentsService } from "./payments.service";

@Controller("payments")
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Public()
  @Post("webhook")
  webhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers("x-razorpay-signature") signature?: string,
    @Headers("x-razorpay-event-id") eventId?: string,
  ) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    return this.payments.handleRazorpayWebhook(rawBody, signature, eventId);
  }

  @Roles("CUSTOMER")
  @Post(":orderId/retry")
  retry(@CurrentUser() user: AuthUser, @Param("orderId") orderId: string) {
    return this.payments.retryPayment(user, orderId);
  }
}
