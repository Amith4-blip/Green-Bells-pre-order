process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
process.env.JWT_SECRET = "test-jwt-secret-must-be-long-enough-1234";
process.env.OTP_HMAC_SECRET = "test-otp-secret";

import { NotificationsService } from "../src/notifications/notifications.service";

describe("NotificationsService SMS OTP providers", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.SMS_PROVIDER;
    delete process.env.MSG91_AUTH_KEY;
    delete process.env.MSG91_TEMPLATE_ID;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_FROM_NUMBER;
    jest.restoreAllMocks();
  });

  it("does not call HTTP fetch in console mode", async () => {
    process.env.SMS_PROVIDER = "console";
    const fetchMock = jest.fn();
    global.fetch = fetchMock as any;

    const svc = new NotificationsService({ query: jest.fn() } as any);
    await svc.sendSmsOtp("+919876543210", "123456");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("dispatches OTP via MSG91 flow API", async () => {
    process.env.SMS_PROVIDER = "msg91";
    process.env.MSG91_AUTH_KEY = "msg91_test_key";
    process.env.MSG91_TEMPLATE_ID = "tpl_test_123";

    const fetchMock = jest.fn(async () => ({ ok: true, text: async () => "ok" }));
    global.fetch = fetchMock as any;

    const svc = new NotificationsService({ query: jest.fn() } as any);
    await svc.sendSmsOtp("+919876543210", "654321");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://control.msg91.com/api/v5/flow/",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ authkey: "msg91_test_key" }),
      }),
    );
    const body = JSON.parse((fetchMock.mock.calls[0] as any)[1].body);
    expect(body.template_id).toBe("tpl_test_123");
    expect(body.recipients).toEqual([{ mobiles: "919876543210", otp: "654321" }]);
  });

  it("dispatches OTP via Twilio Messages API", async () => {
    process.env.SMS_PROVIDER = "twilio";
    process.env.TWILIO_ACCOUNT_SID = "AC123";
    process.env.TWILIO_AUTH_TOKEN = "tok_secret";
    process.env.TWILIO_FROM_NUMBER = "+15550001111";

    const fetchMock = jest.fn(async () => ({ ok: true, text: async () => "{}" }));
    global.fetch = fetchMock as any;

    const svc = new NotificationsService({ query: jest.fn() } as any);
    await svc.sendSmsOtp("+919876543210", "112233");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: `Basic ${Buffer.from("AC123:tok_secret").toString("base64")}`,
        }),
      }),
    );
    const bodyStr = (fetchMock.mock.calls[0] as any)[1].body as string;
    expect(bodyStr).toContain("To=%2B919876543210");
    expect(bodyStr).toContain("112233");
  });

  it("throws when provider credentials are missing", async () => {
    process.env.SMS_PROVIDER = "msg91";
    const svc = new NotificationsService({ query: jest.fn() } as any);
    await expect(svc.sendSmsOtp("+919876543210", "123456")).rejects.toThrow("MSG91_AUTH_KEY");
  });
});
