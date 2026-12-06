import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import {
  decryptMessage,
  encryptMessage,
  normalizeMessageKey,
} from "./crypto";

const key = randomBytes(32);

describe("message encryption (v1 AES-256-GCM)", () => {
  it("round-trips a message", () => {
    const ciphertext = encryptMessage("Namaste! Is the room still free?", key);
    expect(ciphertext.startsWith("v1.")).toBe(true);
    expect(ciphertext).not.toContain("Namaste");
    expect(decryptMessage(ciphertext, key)).toBe("Namaste! Is the room still free?");
  });

  it("produces a different ciphertext every time (random IV)", () => {
    const a = encryptMessage("same text", key);
    const b = encryptMessage("same text", key);
    expect(a).not.toBe(b);
    expect(decryptMessage(a, key)).toBe("same text");
    expect(decryptMessage(b, key)).toBe("same text");
  });

  it("rejects a tampered payload", () => {
    const ciphertext = encryptMessage("do not change me", key);
    const parts = ciphertext.split(".");
    const tampered = [...parts];
    tampered[3] = Buffer.from("tampered").toString("base64");
    expect(decryptMessage(tampered.join("."), key)).toBeNull();
  });

  it("rejects the wrong key", () => {
    const ciphertext = encryptMessage("secret", key);
    expect(decryptMessage(ciphertext, randomBytes(32))).toBeNull();
  });

  it("rejects malformed payloads and unknown versions", () => {
    expect(decryptMessage("", key)).toBeNull();
    expect(decryptMessage("v2.a.b.c", key)).toBeNull();
    expect(decryptMessage("v1.only.three", key)).toBeNull();
  });

  it("accepts a 32-byte base64 key and rejects other lengths", () => {
    const raw = randomBytes(32).toString("base64");
    expect(normalizeMessageKey(raw, "fallback").length).toBe(32);
    expect(() => normalizeMessageKey(Buffer.from("short").toString("base64"), "x")).toThrow();
  });

  it("derives a stable dev key when none is configured", () => {
    const derived = normalizeMessageKey(undefined, "dev-secret");
    expect(derived.length).toBe(32);
    expect(normalizeMessageKey(undefined, "dev-secret").equals(derived)).toBe(true);
    expect(normalizeMessageKey(undefined, "other-secret").equals(derived)).toBe(false);
  });

  it("refuses to derive a key in production", () => {
    expect(() =>
      normalizeMessageKey(undefined, "dev-secret", { production: true }),
    ).toThrow(/MESSAGE_ENCRYPTION_KEY is required/);
    expect(() =>
      normalizeMessageKey(undefined, "dev-secret", { production: false }),
    ).not.toThrow();
    expect(
      normalizeMessageKey(randomBytes(32).toString("base64"), "dev", {
        production: true,
      }).length,
    ).toBe(32);
  });
});
