import type { Metadata } from "next";
import Link from "next/link";
import { CookieSettingsButton } from "@/components/privacy/CookieSettingsButton";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { COOKIES_PATH, EN_PATH } from "@/lib/content/legal-paths";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Cookies",
  description: "Cookies and browser storage used by the SPST school library.",
  path: "/en/cookies",
  alternateLanguages: { sk: COOKIES_PATH, en: "/en/cookies" },
});

export default function EnglishCookiesPage() {
  return (
    <LegalPage
      lang="en"
      eyebrow="SPST Library · cookies"
      title="Cookies and storage"
      lead="Sign-in and your saved choice are necessary. Analytics and the embedded map start only after consent."
      updated="31 December 2026"
    >
      <LegalSection title="Necessary">
        <p>
          Session cookie `spst_sid` / `__Host-spst_sid`, consent record, theme,
          dismissed guide, and temporary Microsoft sign-in state in the browser
          tab.
        </p>
      </LegalSection>
      <LegalSection title="Optional">
        <p>
          First-party visit statistics without storing IP addresses, and the
          OpenStreetMap embed. Rejecting them does not block the catalogue.
        </p>
        <div className="mt-4">
          <CookieSettingsButton label="Change cookie choice" />
        </div>
      </LegalSection>
      <p className="text-sm">
        <Link href={EN_PATH} className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage">
          Back to English information
        </Link>
      </p>
    </LegalPage>
  );
}
