import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { CONTACT_PATH, EN_PATH } from "@/lib/content/legal-paths";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact",
  description: "Contact and operator details for the SPST school library.",
  path: "/en/contact",
  alternateLanguages: { sk: CONTACT_PATH, en: "/en/contact" },
});

export default function EnglishContactPage() {
  return (
    <LegalPage
      lang="en"
      eyebrow="SPST Library · contact"
      title="Contact and operator"
      lead="The catalogue is run by the school library of Stredná priemyselná škola technická in Bardejov."
    >
      <LegalSection title="Operator">
        <p>
          {siteConfig.address}. IČO {siteConfig.ico}, DIČ {siteConfig.dic}.
          Founder: Prešov Self-Governing Region.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>
          {siteConfig.email} · {siteConfig.phone} · content administrator{" "}
          {siteConfig.contentAdminEmail}.
        </p>
      </LegalSection>
      <LegalSection title="Hours">
        <p>
          The website is available continuously. In-person loans follow the
          school library desk hours. Confirm the current time with the librarian
          or the school office.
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
