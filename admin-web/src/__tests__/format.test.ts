import { describe, expect, it } from "vitest";
import { formatInr, rupeesToPaise, statusLabel } from "../lib/format";

describe("Admin formatting helpers", () => {
  it("formats paise as INR rupees", () => {
    expect(formatInr(59900)).toContain("599");
    expect(formatInr(4050)).toContain("40.5");
  });

  it("converts rupee inputs cleanly to integer paise", () => {
    expect(rupeesToPaise("68.5")).toBe(6850);
    expect(rupeesToPaise(499)).toBe(49900);
    expect(rupeesToPaise("-5")).toBe(0);
  });

  it("formats enum status labels cleanly", () => {
    expect(statusLabel("OUT_FOR_DELIVERY")).toBe("OUT FOR DELIVERY");
  });
});
