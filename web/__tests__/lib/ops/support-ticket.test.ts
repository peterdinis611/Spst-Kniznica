import { describe, expect, it } from "vitest";
import {
  isSupportTicketCode,
  safeRelativePath,
  sanitizeSupportTicketPayload,
  toPlainText,
} from "@/lib/ops/support-ticket";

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
      subject: "Zlá signatúra",
      reporterEmail: "jana@spst.sk",
      source: "web",
    });
  });

  it("drops encoded XSS and unsafe page paths", () => {
    expect(toPlainText("&lt;script&gt;alert(1)&lt;/script&gt;Katalóg", 160)).toBe(
      "Katalóg",
    );
    expect(safeRelativePath("javascript:alert(1)")).toBeUndefined();
    expect(safeRelativePath("//evil.example")).toBeUndefined();
    expect(safeRelativePath("/books?q=fyzika")).toBe("/books?q=fyzika");

    const payload = sanitizeSupportTicketPayload({
      subject: "<img src=x onerror=alert(1)>Chyba",
      message: "Dosť dlhý popis problému s katalógom.",
      pagePath: "javascript:alert(1)",
      reporterName: "Jana",
      reporterEmail: "jana@spst.sk",
    });
    expect(payload?.subject).toBe("Chyba");
    expect(payload?.pagePath).toBeUndefined();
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

  it("accepts only generated ticket codes", () => {
    expect(isSupportTicketCode("T-A1B2C3")).toBe(true);
    expect(isSupportTicketCode("<img src=x onerror=alert(1)>")).toBe(false);
  });
});
