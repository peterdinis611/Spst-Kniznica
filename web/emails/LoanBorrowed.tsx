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

export type LoanBorrowedProps = {
  borrowerName?: string;
  bookTitle?: string;
  dueDate?: string;
  borrowedAt?: string;
  myLibraryUrl?: string;
  catalogUrl?: string;
};

/** Sent when staff checks out a reservation (pôžička vydaná). */
export default function LoanBorrowed({
  borrowerName = "{{BorrowerName}}",
  bookTitle = "{{BookTitle}}",
  dueDate = "{{DueDate}}",
  borrowedAt = "{{BorrowedAt}}",
  myLibraryUrl = "{{MyLibraryUrl}}",
  catalogUrl = "{{CatalogUrl}}",
}: LoanBorrowedProps) {
  return (
    <SpstEmailLayout
      preview={`Požičané: ${bookTitle}. Vráť do ${dueDate} na pulte knižnice SPST.`}
      myLibraryUrl={myLibraryUrl}
      catalogUrl={catalogUrl}
      accentColor={s.colors.forest}
    >
      <StatusBadge label="Výpožička potvrdená" tone="forest" />
      <Text style={s.greeting}>Ahoj {borrowerName},</Text>
      <Text style={s.title}>Kniha je úspešne požičaná</Text>
      <Text style={s.body}>
        Vyzdvihol si / vyzdvihla si titul z knižnice SPST. Výpožička je aktívna
        a od dnešného dňa ti plynie lehota vrátenia. Prehľad všetkých výpožičiek,
        termínov a žiadostí o predĺženie nájdeš kedykoľvek v Mojej knižnici.
      </Text>

      <InfoCard>
        <InfoRow label="Titul" value={bookTitle} />
        <InfoRow label="Dátum vydania" value={borrowedAt} />
        <InfoRow label="Vrátiť do" value={dueDate} highlight />
        <InfoRow label="Miesto vrátenia" value={libraryFacts.place} />
        <InfoRow label="Otváracie hodiny" value={libraryFacts.hours} last />
      </InfoCard>

      <StepList
        title="Ako s knihou naložiť"
        tone="forest"
        steps={[
          {
            n: "1",
            text: "Skontroluj stav výpožičky v Mojej knižnici — tam uvidíš aj presný termín.",
          },
          {
            n: "2",
            text: "Pred vypršaním ti pošleme automatickú pripomienku. Predĺženie žiadaj včas, ak na titul nečaká ďalší záujemca.",
          },
          {
            n: "3",
            text: "Knihu vráť osobne na výpožičnom pulte počas otváracích hodín. Po zázname vrátenia ti príde potvrdenie.",
          },
        ]}
      />

      <CalloutBox
        title="Pravidlá knižnice"
        tone="forest"
        items={[
          "S knihou zaobchádzaj šetrne, aby poslúžila aj ďalším žiakom a učiteľom.",
          "Po termíne sa môžu zablokovať ďalšie rezervácie, kým titul nevrátiš.",
          "Otázky k výpožičke vybavíš na pulte alebo cez Nahlásiť chybu na webe.",
        ]}
      />

      <Button href={myLibraryUrl} style={s.cta}>
        Otvoriť Moju knižnicu
      </Button>
      <Link href={catalogUrl} style={s.secondaryLink}>
        Katalóg knižnice
      </Link>
    </SpstEmailLayout>
  );
}
