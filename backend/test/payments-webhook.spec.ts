import { hmacSha256Hex, verifyRazorpayWebhookSignature } from "../src/common/crypto.util";

describe("Razorpay webhook signature verification", () => {
  const secret = "whsec_test_green_bells";
  const rawBody = Buffer.from(
    JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: "pay_123", order_id: "order_456", amount: 9000 } } },
    }),
  );

  it("accepts a valid HMAC-SHA256 signature", () => {
    const validSig = hmacSha256Hex(rawBody, secret);
    expect(verifyRazorpayWebhookSignature(rawBody, validSig, secret)).toBe(true);
  });

  it("rejects a tampered body", () => {
    const validSig = hmacSha256Hex(rawBody, secret);
    const tampered = Buffer.from(rawBody.toString("utf8").replace("9000", "100"));
    expect(verifyRazorpayWebhookSignature(tampered, validSig, secret)).toBe(false);
  });

  it("rejects missing signature or wrong secret", () => {
    const wrongSig = hmacSha256Hex(rawBody, "wrong_secret");
    expect(verifyRazorpayWebhookSignature(rawBody, undefined, secret)).toBe(false);
    expect(verifyRazorpayWebhookSignature(rawBody, wrongSig, secret)).toBe(false);
  });
});
