import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import {
  accessibilityGaps,
  accessibilitySupports,
} from "@/lib/content/accessibility";
import { ACCESSIBILITY_PATH, EN_PATH } from "@/lib/content/legal-paths";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Accessibility statement",
  description: "Accessibility statement for the SPST school library website.",
  path: "/en/accessibility",
  alternateLanguages: {
    sk: ACCESSIBILITY_PATH,
    en: "/en/accessibility",
  },
});

export default function EnglishAccessibilityPage() {
  return (
    <LegalPage
      lang="en"
      eyebrow="SPST Library · accessibility"
      title="Accessibility statement"
      lead="The school aims to make this library website usable under Act 95/2019 and Decree 78/2020."
      updated="1 January 2027"
    >
      <LegalSection title="Compliance">
        <p>
          The site is partially compliant with WCAG 2.1 levels A and AA. This
          statement is based on the school’s self-assessment.
        </p>
      </LegalSection>
      <LegalSection title="Built-in catalogue support">
        <ul className="mt-3 space-y-4">
          {accessibilitySupports.map((item) => (
            <li key={item.titleEn}>
              <p className="font-medium text-ink">{item.titleEn}</p>
              <p className="mt-1">{item.detailEn}</p>
            </li>
          ))}
        </ul>
      </LegalSection>
      <LegalSection title="Known limitations">
        <ul className="mt-3 list-disc space-y-2 pl-5">
          {accessibilityGaps.map((gap) => (
            <li key={gap.titleEn}>
              <p className="font-medium text-ink">{gap.titleEn}</p>
              <p className="mt-1">{gap.detailEn}</p>
            </li>
          ))}
        </ul>
      </LegalSection>
      <LegalSection title="Feedback">
        <p>
          Report a barrier via Report an issue, {siteConfig.email} or{" "}
          {siteConfig.phone}. If the school does not remedy it, contact MIRRI at{" "}
          {siteConfig.mirriEmail}.
        </p>
        <p className="mt-3">
          <Link href="/report-issue" className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage">
            Report an issue
          </Link>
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
