import { Button, Link, Text } from "@react-email/components";
import {
  CalloutBox,
  InfoCard,
  InfoRow,
  SpstEmailLayout,
  StatusBadge,
  emailStyles as s } from "./_components/SpstEmailLayout";

export type WaitlistReadyProps = {
  borrowerName?: string;
  bookTitle?: string;
  dueDate?: string;
  myLibraryUrl?: string;
  catalogUrl?: string;
};

export default function WaitlistReady({
  borrowerName = "{{BorrowerName}}",
  bookTitle = "{{BookTitle}}",
  dueDate = "{{DueDate}}",
  myLibraryUrl = "{{MyLibraryUrl}}",
  catalogUrl = "{{CatalogUrl}}",
}: WaitlistReadyProps) {
  return (
    <SpstEmailLayout
      preview={`Pripravené na vyzdvihnutie: ${bookTitle}`}
      myLibraryUrl={myLibraryUrl}
      catalogUrl={catalogUrl}
      accentColor={s.colors.accent}
    >
      <StatusBadge label="Rezervácia pripravená" tone="accent" />
      <Text style={s.greeting}>Ahoj {borrowerName},</Text>
      <Text style={s.title}>Kniha z čakacieho zoznamu je pripravená</Text>
      <Text style={s.body}>
        Dobrá správa — titul, na ktorý si čakal/a, sa uvoľnil a je pre teba
        rezervovaný na pulte knižnice SPST. Vyzdvihni si ho do uvedeného
        termínu, inak rezervácia automaticky prepadne ďalšiemu záujemcovi.
      </Text>

      <InfoCard>
        <InfoRow label="Titul" value={bookTitle} />
        <InfoRow label="Vyzdvihnúť do" value={dueDate} highlight />
        <InfoRow label="Miesto" value="Knižnica SPŠT · Komenského 5" last />
      </InfoCard>

      <CalloutBox
        title="Ako vyzdvihnúť knihu"
        tone="accent"
        items={[
          "Príď do knižnice SPST počas otváracích hodín.",
          "Nahlás svoje meno alebo ukáž aktívnu rezerváciu v Mojej knižnici.",
          "Po vydaní ti začne plynúť štandardná výpožičná lehota.",
        ]}
      />

      <Button href={myLibraryUrl} style={s.cta}>
        Detail rezervácie
      </Button>
      <Link href={catalogUrl} style={s.secondaryLink}>
        Prehliadať katalóg
      </Link>
    </SpstEmailLayout>
  );
}
