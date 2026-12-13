import { describe, it, expect } from "vitest";
import { isValidBreBKey, normalizeBreBKey } from "./bre-b";

describe("Bre-B keys", () => {
  it("normalizes phone numbers", () => {
    expect(normalizeBreBKey("phone", "+57 300 123 4567")).toBe("3001234567");
    expect(normalizeBreBKey("phone", "300-123-4567")).toBe("3001234567");
  });

  it("normalizes emails and documents", () => {
    expect(normalizeBreBKey("email", " Ana@Mail.COM ")).toBe("ana@mail.com");
    expect(normalizeBreBKey("document", "8.060.571")).toBe("8060571");
  });

  it("adds the missing @ to alphanumeric keys", () => {
    expect(normalizeBreBKey("alphanumeric", "parcelajalisco")).toBe(
      "@parcelajalisco"
    );
    expect(normalizeBreBKey("alphanumeric", "@parcelajalisco")).toBe(
      "@parcelajalisco"
    );
  });

  it("validates each key type", () => {
    expect(isValidBreBKey("phone", "3001234567")).toBe(true);
    expect(isValidBreBKey("phone", "6041234567")).toBe(false);
    expect(isValidBreBKey("email", "ana@mail.com")).toBe(true);
    expect(isValidBreBKey("email", "ana@")).toBe(false);
    expect(isValidBreBKey("document", "8060571")).toBe(true);
    expect(isValidBreBKey("alphanumeric", "@parcelajalisco")).toBe(true);
    expect(isValidBreBKey("alphanumeric", "parcelajalisco")).toBe(false);
    expect(isValidBreBKey("merchant", "0012345")).toBe(true);
  });
});
