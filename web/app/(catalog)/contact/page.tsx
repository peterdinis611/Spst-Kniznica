import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { EN_CONTACT_PATH } from "@/lib/content/legal-paths";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = buildPageMetadata({
  title: "Kontakt",
  description:
    "Kontakt, IČO a prevádzkovateľ školského katalógu SPST Knižnica v Bardejove.",
  path: "/contact",
  keywords: ["kontakt", "IČO"],
  alternateLanguages: { sk: "/contact", en: EN_CONTACT_PATH },
});

export default function ContactPage() {
  return (
    <LegalPage
      eyebrow="SPST Knižnica · kontakt"
      title="Kontakt a prevádzkovateľ"
      lead="Web prevádzkuje školská knižnica Strednej priemyselnej školy technickej v Bardejove."
    >
      <LegalSection title="Správca obsahu a prevádzkovateľ">
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="font-mono text-[10px] tracking-[0.14em] uppercase">
              Škola
            </dt>
            <dd className="mt-1 text-ink">{siteConfig.address}</dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] tracking-[0.14em] uppercase">
              IČO / DIČ
            </dt>
            <dd className="mt-1 text-ink">
              {siteConfig.ico} / {siteConfig.dic}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] tracking-[0.14em] uppercase">
              E-mail
            </dt>
            <dd className="mt-1">
              <a className="text-ink underline decoration-rule underline-offset-4" href={`mailto:${siteConfig.email}`}>
                {siteConfig.email}
              </a>
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] tracking-[0.14em] uppercase">
              Telefón
            </dt>
            <dd className="mt-1">
              <a
                className="text-ink underline decoration-rule underline-offset-4"
                href={`tel:${siteConfig.phone.replace(/\s/g, "")}`}
              >
                {siteConfig.phone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] tracking-[0.14em] uppercase">
              Správca obsahu a technický prevádzkovateľ
            </dt>
            <dd className="mt-1">
              <a
                className="text-ink underline decoration-rule underline-offset-4"
                href={`mailto:${siteConfig.contentAdminEmail}`}
              >
                {siteConfig.contentAdminEmail}
              </a>
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[10px] tracking-[0.14em] uppercase">
              Zriaďovateľ
            </dt>
            <dd className="mt-1 text-ink">{siteConfig.founder}</dd>
          </div>
        </dl>
      </LegalSection>
      <LegalSection title="Účel webu a služby">
        <p>
          SPST Knižnica je školský katalóg kníh, autorov a kategórií. Žiaci a
          učitelia tu hľadajú fond, rezervujú titul a sledujú výpožičky.
          Vyzdvihnutie a vrátenie prebieha osobne na výpožičnom pulte.
        </p>
      </LegalSection>
      <LegalSection title="Hodiny">
        <p>
          Web je dostupný nepretržite. Osobný pult funguje počas prevádzky
          školskej knižnice. Aktuálny čas over u knihovníka alebo na
          sekretariáte školy.
        </p>
      </LegalSection>
      <p className="text-sm text-muted-foreground">
        English:{" "}
        <Link
          href={EN_CONTACT_PATH}
          className="font-medium text-ink underline decoration-rule underline-offset-4 hover:text-sage"
        >
          Contact
        </Link>
      </p>
    </LegalPage>
  );
}
