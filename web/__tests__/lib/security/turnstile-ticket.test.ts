import { describe, expect, it } from "vitest";
import {
  mintTurnstileTicket,
  verifyTurnstileTicket,
} from "@/lib/security/turnstile-ticket";

describe("turnstile ticket", () => {
  it("round-trips a freshly minted ticket", async () => {
    process.env.SPST_SESSION_SECRET = "test-session-secret-at-least-32chars";
    const ticket = await mintTurnstileTicket();
    await expect(verifyTurnstileTicket(ticket)).resolves.toBe(true);
  });

  it("rejects a tampered ticket", async () => {
    process.env.SPST_SESSION_SECRET = "test-session-secret-at-least-32chars";
    const ticket = await mintTurnstileTicket();
    await expect(verifyTurnstileTicket(`${ticket}00`)).resolves.toBe(false);
  });
});
