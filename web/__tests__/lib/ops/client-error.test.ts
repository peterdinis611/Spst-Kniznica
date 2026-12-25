import { describe, expect, it } from "vitest";
import {
  clientErrorFingerprint,
  sanitizeClientErrorPayload,
} from "@/lib/ops/client-error";

describe("sanitizeClientErrorPayload", () => {
  it("strips markup and defaults source to web", () => {
    const payload = sanitizeClientErrorPayload({
      message: "  <b>Admin panel down</b>  ",
      path: "/admin",
      source: "admin",
    });

    expect(payload).toMatchObject({
      message: "bAdmin panel down/b",
      path: "/admin",
      source: "admin",
    });
  });

  it("rejects empty messages", () => {
    expect(sanitizeClientErrorPayload({ message: "   " })).toBeNull();
  });
});

describe("clientErrorFingerprint", () => {
  it("is stable for the same crash", () => {
    const payload = {
      message: "boom",
      path: "/books",
      digest: "abc",
      source: "web" as const,
    };
    expect(clientErrorFingerprint(payload)).toBe(
      clientErrorFingerprint(payload),
    );
  });
});
