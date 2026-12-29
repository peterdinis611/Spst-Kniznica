import { Button, Link, Text } from "@react-email/components";
import {
  CalloutBox,
  InfoCard,
  InfoRow,
  SpstEmailLayout,
  StatusBadge,
  StepList,
  emailStyles as s,
  libraryFacts,
} from "./_components/SpstEmailLayout";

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
      preview={`Vrátené: ${bookTitle}. Ďakujeme, výpožička je uzatvorená.`}
      catalogUrl={catalogUrl}
      myLibraryUrl={myLibraryUrl}
      accentColor={s.colors.forest}
    >
      <StatusBadge label="Kniha vrátená" tone="forest" />
      <Text style={s.greeting}>Ahoj {borrowerName},</Text>
      <Text style={s.title}>Ďakujeme za vrátenie knihy</Text>
      <Text style={s.body}>
        Potvrdzujeme, že titul bol riadne vrátený a opäť zaradený do
        knižničného fondu SPST. Výpožička je týmto uzatvorená a v Mojej knižnici
        ju nájdeš v histórii.
      </Text>

      <InfoCard>
        <InfoRow label="Titul" value={bookTitle} />
        <InfoRow label="Dátum vrátenia" value={returnedAt} />
        <InfoRow label="Miesto" value={libraryFacts.place} />
        <InfoRow label="Stav" value="Vrátené do fondu" last />
      </InfoCard>

      <StepList
        title="Čo ďalej"
        tone="forest"
        steps={[
          {
            n: "1",
            text: "Skontroluj históriu v Mojej knižnici. Ak tam výpožička ešte visí ako otvorená, ozvi sa na pulte.",
          },
          {
            n: "2",
            text: "Ak na tento titul čakal niekto v rade, systém ho posunie ďalšiemu záujemcovi.",
          },
          {
            n: "3",
            text: "V katalógu si môžeš hneď rezervovať ďalšiu knihu alebo sa zaradiť do čakacieho zoznamu.",
          },
        ]}
      />

      <CalloutBox
        title="Dobré vedieť"
        tone="forest"
        items={[
          "Včasné vrátenie uvoľní kapacitu na ďalšie rezervácie.",
          "Históriu všetkých výpožičiek máš stále v Mojej knižnici.",
          "Katalóg obsahuje odbornú aj krásnu literatúru pre žiakov SPŠT.",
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
