import { Button, Link, Text } from "@react-email/components";
import {
  CalloutBox,
  InfoCard,
  InfoRow,
  SpstEmailLayout,
  StatusBadge,
  emailStyles as s } from "./_components/SpstEmailLayout";

export type LoanReturnedProps = {
  borrowerName?: string;
  bookTitle?: string;
  returnedAt?: string;
  catalogUrl?: string;
  myLibraryUrl?: string;
};

/** Sent when a loan is marked returned. */
export default function LoanReturned({
  borrowerName = "{{BorrowerName}}",
  bookTitle = "{{BookTitle}}",
  returnedAt = "{{ReturnedAt}}",
  catalogUrl = "{{CatalogUrl}}",
  myLibraryUrl = "{{MyLibraryUrl}}",
}: LoanReturnedProps) {
  return (
    <SpstEmailLayout
      preview={`Vrátené: ${bookTitle}`}
      catalogUrl={catalogUrl}
      myLibraryUrl={myLibraryUrl}
      accentColor={s.colors.forest}
    >
      <StatusBadge label="Kniha vrátená" tone="forest" />
      <Text style={s.greeting}>Ahoj {borrowerName},</Text>
      <Text style={s.title}>Ďakujeme za vrátenie knihy</Text>
      <Text style={s.body}>
        Potvrdzujeme, že titul bol riadne vrátený a opäť zaradený do
        knižničného fondu SPST. Výpožička je týmto uzatvorená.
      </Text>

      <InfoCard>
        <InfoRow label="Titul" value={bookTitle} />
        <InfoRow label="Dátum vrátenia" value={returnedAt} />
        <InfoRow label="Stav" value="Vrátené do fondu" last />
      </InfoCard>

      <CalloutBox
        title="Čo ďalej?"
        tone="forest"
        items={[
          "Históriu všetkých svojich výpožičiek nájdeš v Mojej knižnici.",
          "V katalógu na teba čaká vyše 50 000 titulov odbornej aj krásnej literatúry.",
        ]}
      />

      <Button href={catalogUrl} style={s.cta}>
        Prehliadať katalóg
      </Button>
      <Link href={myLibraryUrl} style={s.secondaryLink}>
        Moja knižnica
      </Link>
    </SpstEmailLayout>
  );
}
