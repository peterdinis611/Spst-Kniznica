import { describe, expect, it } from "vitest";
import { sanitizeSupportTicketPayload } from "@/lib/ops/support-ticket";

describe("sanitizeSupportTicketPayload", () => {
  it("accepts a complete report and strips markup", () => {
    const payload = sanitizeSupportTicketPayload({
      kind: "catalog",
      subject: "  <b>Zlá signatúra</b>  ",
      message: "Pri titule 1984 je iná signatúra ako na polici.",
      pagePath: "/books",
      reporterName: "Jana",
      reporterEmail: "Jana@SPST.sk",
    });

    expect(payload).toMatchObject({
      kind: "catalog",
      subject: "bZlá signatúra/b",
      reporterEmail: "jana@spst.sk",
      source: "web",
    });
  });

  it("rejects honeypot, short copy, and invalid email", () => {
    expect(
      sanitizeSupportTicketPayload({
        subject: "Chyba",
        message: "Dosť dlhý popis problému.",
        reporterName: "Jana",
        reporterEmail: "jana@spst.sk",
        website: "https://spam.test",
      }),
    ).toBeNull();

    expect(
      sanitizeSupportTicketPayload({
        subject: "Chyba",
        message: "krátke",
        reporterName: "Jana",
        reporterEmail: "jana@spst.sk",
      }),
    ).toBeNull();

    expect(
      sanitizeSupportTicketPayload({
        subject: "Chyba",
        message: "Dosť dlhý popis problému.",
        reporterName: "Jana",
        reporterEmail: "nie-email",
      }),
    ).toBeNull();
  });
});
