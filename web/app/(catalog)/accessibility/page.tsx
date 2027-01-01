import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import {
  accessibilityFeedback,
  accessibilityGaps,
  accessibilityStatus,
  accessibilitySupports,
  accessibilityUpdated,
} from "@/lib/content/accessibility";
import { EN_ACCESSIBILITY_PATH } from "@/lib/content/legal-paths";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Vyhlásenie o prístupnosti",
  description:
    "Vyhlásenie o prístupnosti webu SPST Knižnica podľa štandardov verejnej správy.",
  path: "/accessibility",
  keywords: ["prístupnosť", "WCAG", "čítačka obrazovky", "sluchové postihnutie"],
  alternateLanguages: {
    sk: "/accessibility",
    en: EN_ACCESSIBILITY_PATH,
  },
});

export default function AccessibilityPage() {
  return (
    <LegalPage
      eyebrow="SPST Knižnica · prístupnosť"
      title="Vyhlásenie o prístupnosti"
      lead={`${siteConfig.address.split(",")[0]} sa zaväzuje sprístupniť web knižnice v súlade so zákonom č. 95/2019 Z. z. a vyhláškou č. 78/2020 Z. z.`}
      updated={accessibilityUpdated}
    >
      <LegalSection title="Stav súladu">
        <p>
          Tento web je <strong className="text-ink">{accessibilityStatus}</strong>{" "}
          s pravidlami WCAG 2.1 na úrovni A a AA. Vyhlásenie vzniklo
          samohodnotením školy.
        </p>
      </LegalSection>
      <LegalSection title="Vstavaná podpora v katalógu">
        <ul className="mt-3 space-y-4">
          {accessibilitySupports.map((item) => (
            <li key={item.title}>
              <p className="font-medium text-ink">{item.title}</p>
              <p className="mt-1">{item.detail}</p>
            </li>
          ))}
        </ul>
      </LegalSection>
      <LegalSection title="Čo ešte nie je plne prístupné">
        <ul className="mt-3 space-y-4">
          {accessibilityGaps.map((gap) => (
            <li key={gap.title}>
              <p className="font-medium text-ink">{gap.title}</p>
              <p className="mt-1">{gap.detail}</p>
            </li>
          ))}
        </ul>
      </LegalSection>
      <LegalSection title="Spätná väzba a náprava">
        <p>{accessibilityFeedback}</p>
        <p className="mt-3">
          Formulár:{" "}
          <Link
            href="/report-issue"
            className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
          >
            Nahlásiť chybu
          </Link>
          . Pri hlásení uveď, že ide o prístupnosť.
        </p>
      </LegalSection>
      <p className="text-sm text-muted-foreground">
        English:{" "}
        <Link
          href={EN_ACCESSIBILITY_PATH}
          className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
        >
          Accessibility statement
        </Link>
      </p>
    </LegalPage>
  );
}
