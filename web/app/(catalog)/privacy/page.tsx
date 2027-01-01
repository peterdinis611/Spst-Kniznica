import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { privacySections, privacyUpdated } from "@/lib/content/privacy";
import { COOKIES_PATH, EN_PRIVACY_PATH } from "@/lib/content/legal-paths";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Ochrana osobných údajov",
  description:
    "Ako SPST Knižnica spracúva údaje čitateľov, výpožičky, tikety a analytiku.",
  path: "/privacy",
  keywords: ["GDPR", "ochrana osobných údajov"],
  alternateLanguages: { sk: "/privacy", en: EN_PRIVACY_PATH },
});

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="SPST Knižnica · súkromie"
      title="Ochrana osobných údajov"
      lead="Škola spracúva údaje len na prevádzku knižnice. Verejný katalóg nevyžaduje účet."
      updated={privacyUpdated}
    >
      {privacySections.map((section) => (
        <LegalSection key={section.title} title={section.title}>
          {"body" in section && section.body ? <p>{section.body}</p> : null}
          {"items" in section && section.items ? (
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </LegalSection>
      ))}
      <p className="text-sm text-muted-foreground">
        Podrobnosti o cookies sú na stránke{" "}
        <Link
          href={COOKIES_PATH}
          className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
        >
          Cookies
        </Link>
        . English:{" "}
        <Link
          href={EN_PRIVACY_PATH}
          className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
        >
          Privacy
        </Link>
        .
      </p>
    </LegalPage>
  );
}
