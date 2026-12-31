import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import {
  EN_ACCESSIBILITY_PATH,
  EN_CONTACT_PATH,
  EN_COOKIES_PATH,
  EN_PRIVACY_PATH,
} from "@/lib/content/legal-paths";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "English information",
  description:
    "Operator, contact, purpose and library services of the SPST Bardejov school catalogue.",
  path: "/en",
  keywords: ["English", "contact", "SPST library"],
});

export default function EnglishInfoPage() {
  return (
    <LegalPage
      lang="en"
      eyebrow="SPST Library · English"
      title="School library catalogue"
      lead="SPST Knižnica is the school catalogue of Stredná priemyselná škola technická in Bardejov. Students and teachers search the collection, reserve a title and follow loans. Pickup and return happen in person at the library desk."
    >
      <LegalSection title="Operator">
        <p>
          {siteConfig.address}. Company ID (IČO) {siteConfig.ico}, tax ID (DIČ){" "}
          {siteConfig.dic}. Founder: Prešov Self-Governing Region. Content
          administrator: {siteConfig.contentAdminEmail}.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>
          Email{" "}
          <a className="text-ink underline decoration-rule underline-offset-4" href={`mailto:${siteConfig.email}`}>
            {siteConfig.email}
          </a>
          , phone {siteConfig.phone}. The website is available continuously.
          Desk hours follow the school library schedule; ask the librarian or
          the school office.
        </p>
      </LegalSection>
      <LegalSection title="Services">
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>Public catalogue of books, authors and categories.</li>
          <li>Reservations and reader account after school Microsoft sign-in.</li>
          <li>Issue desk for pickup, return and extensions.</li>
        </ul>
      </LegalSection>
      <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage" href={EN_CONTACT_PATH}>
          Contact
        </Link>
        <Link className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage" href={EN_PRIVACY_PATH}>
          Privacy
        </Link>
        <Link className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage" href={EN_COOKIES_PATH}>
          Cookies
        </Link>
        <Link className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage" href={EN_ACCESSIBILITY_PATH}>
          Accessibility
        </Link>
        <Link className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage" href="/">
          Slovak site
        </Link>
      </p>
    </LegalPage>
  );
}
