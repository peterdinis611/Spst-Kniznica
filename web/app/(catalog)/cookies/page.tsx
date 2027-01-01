import type { Metadata } from "next";
import Link from "next/link";
import { CookieSettingsButton } from "@/components/privacy/CookieSettingsButton";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { cookieRows, cookiesUpdated } from "@/lib/content/cookies";
import { EN_COOKIES_PATH, PRIVACY_PATH } from "@/lib/content/legal-paths";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Cookies",
  description:
    "Aké cookies a úložisko prehliadača používa SPST Knižnica a kedy treba súhlas.",
  path: "/cookies",
  keywords: ["cookies", "súhlas"],
  alternateLanguages: { sk: "/cookies", en: EN_COOKIES_PATH },
});

export default function CookiesPage() {
  return (
    <LegalPage
      eyebrow="SPST Knižnica · cookies"
      title="Cookies a úložisko"
      lead="Nevyhnutné údaje potrebujeme na prihlásenie a tvoju voľbu. Analytiku a mapu zapneme až po súhlase."
      updated={cookiesUpdated}
    >
      <LegalSection title="Čo ukladáme">
        <div className="mt-4 overflow-x-auto border border-rule">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-paper-deep/70 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              <tr>
                <th className="px-3 py-2">Názov</th>
                <th className="px-3 py-2">Druh</th>
                <th className="px-3 py-2">Účel</th>
                <th className="px-3 py-2">Súhlas</th>
              </tr>
            </thead>
            <tbody>
              {cookieRows.map((row) => (
                <tr key={row.name} className="border-t border-rule align-top">
                  <td className="px-3 py-3 text-ink">{row.name}</td>
                  <td className="px-3 py-3">{row.kind}</td>
                  <td className="px-3 py-3">{row.purpose}</td>
                  <td className="px-3 py-3">{row.consent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LegalSection>
      <LegalSection title="Ako zmeniť voľbu">
        <p>
          Lišta sa ukáže pri prvej návšteve. Neskôr ju otvoríš tlačidlom nižšie
          alebo odkazom Cookies v pätičke. Odmietnutie voliteľných položiek
          katalóg nevypne.
        </p>
        <div className="mt-4">
          <CookieSettingsButton />
        </div>
      </LegalSection>
      <p className="text-sm text-muted-foreground">
        Súvisiace:{" "}
        <Link
          href={PRIVACY_PATH}
          className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
        >
          Ochrana osobných údajov
        </Link>
        {" · "}
        <Link
          href={EN_COOKIES_PATH}
          className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
        >
          English
        </Link>
      </p>
    </LegalPage>
  );
}
