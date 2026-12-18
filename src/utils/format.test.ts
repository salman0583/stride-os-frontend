import { describe, expect, it } from "vitest";

import { formatDateTime, formatINR, greetingFor } from "./format";

describe("formatINR", () => {
  it("uses Indian lakh grouping", () => {
    expect(formatINR(300000)).toBe("₹3,00,000.00");
    expect(formatINR(12345678.5)).toBe("₹1,23,45,678.50");
  });
  it("accepts decimal strings as sent by the API", () => {
    expect(formatINR("1234.50")).toBe("₹1,234.50");
  });
  it("formats zero and negatives", () => {
    expect(formatINR(0)).toBe("₹0.00");
    expect(formatINR(-2500)).toContain("2,500.00");
  });
  it("shows a dash instead of a misleading zero for missing values", () => {
    expect(formatINR(null)).toBe("—");
    expect(formatINR(undefined)).toBe("—");
    expect(formatINR("")).toBe("—");
    expect(formatINR("abc")).toBe("—");
  });
});

describe("date helpers", () => {
  it("formats in Asia/Kolkata regardless of the machine timezone", () => {
    // 2026-01-15 20:00 UTC is 2026-01-16 01:30 in India
    expect(formatDateTime("2026-01-15T20:00:00Z")).toContain("16");
  });
  it("returns a dash for invalid dates", () => {
    expect(formatDateTime("nope")).toBe("—");
    expect(formatDateTime(null)).toBe("—");
  });
  it("greets by Indian time of day", () => {
    expect(greetingFor(new Date("2026-01-15T03:00:00Z"))).toBe("Good morning"); // 08:30 IST
    expect(greetingFor(new Date("2026-01-15T08:00:00Z"))).toBe("Good afternoon"); // 13:30 IST
    expect(greetingFor(new Date("2026-01-15T14:00:00Z"))).toBe("Good evening"); // 19:30 IST
  });
});
