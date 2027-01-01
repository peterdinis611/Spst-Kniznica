import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { EN_PATH, PRIVACY_PATH } from "@/lib/content/legal-paths";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy",
  description: "How the SPST school library processes reader and catalogue data.",
  path: "/en/privacy",
  alternateLanguages: { sk: PRIVACY_PATH, en: "/en/privacy" },
});

export default function EnglishPrivacyPage() {
  return (
    <LegalPage
      lang="en"
      eyebrow="SPST Library · privacy"
      title="Personal data"
      lead="The school processes data only to run the library. The public catalogue does not require an account."
      updated="31 December 2026"
    >
      <LegalSection title="Controller">
        <p>
          {siteConfig.address}. IČO {siteConfig.ico}. Contact {siteConfig.email},{" "}
          {siteConfig.phone}. School-wide notice: {siteConfig.schoolGdprUrl}.
        </p>
      </LegalSection>
      <LegalSection title="Data, purpose and retention">
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>School Microsoft account: name, email, account ID and roles.</li>
          <li>Loans, waitlist, favourites, extensions and fines.</li>
          <li>Issue tickets: name, email, description and page path.</li>
          <li>Optional analytics after consent: path, search and book views. IP addresses are not stored. Kept 90 days.</li>
          <li>Application logs 14 days, sent emails 30 days, admin audit 365 days. Session cookie lasts 1 hour.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Recipients and rights">
        <p>
          Microsoft sign-in, optional Cloudflare Turnstile, school email, hosting,
          and OpenStreetMap only after map consent. Signed-in readers can export
          or erase library data in My library. You may also contact the school or
          the Slovak data-protection authority.
        </p>
      </LegalSection>
      <p className="text-sm">
        <Link href={EN_PATH} className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage">
          Back to English information
        </Link>
      </p>
    </LegalPage>
  );
}
