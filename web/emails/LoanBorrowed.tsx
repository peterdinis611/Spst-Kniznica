import { Button, Link, Text } from "@react-email/components";
import {
  CalloutBox,
  InfoCard,
  InfoRow,
  SpstEmailLayout,
  StatusBadge,
  emailStyles as s } from "./_components/SpstEmailLayout";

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
      preview={`Požičané: ${bookTitle} — vráť do ${dueDate}`}
      myLibraryUrl={myLibraryUrl}
      catalogUrl={catalogUrl}
      accentColor={s.colors.forest}
    >
      <StatusBadge label="Výpožička potvrdená" tone="forest" />
      <Text style={s.greeting}>Ahoj {borrowerName},</Text>
      <Text style={s.title}>Kniha je úspešne požičaná</Text>
      <Text style={s.body}>
        Vyzdvihol si / vyzdvihla si titul z knižnice SPST. Prajeme príjemné
        čítanie — prehľad všetkých aktívnych výpožičiek a termínov nájdeš
        kedykoľvek v Mojej knižnici.
      </Text>

      <InfoCard>
        <InfoRow label="Titul" value={bookTitle} />
        <InfoRow label="Dátum vydania" value={borrowedAt} />
        <InfoRow label="Vrátiť do" value={dueDate} highlight />
        <InfoRow label="Stav" value="Aktívna výpožička" last />
      </InfoCard>

      <CalloutBox
        title="Užitočné informácie"
        tone="forest"
        items={[
          "Pred vypršaním termínu ti pošleme automatickú pripomienku.",
          "Ak budeš potrebovať viac času, v Mojej knižnici môžeš požiadať o predĺženie.",
          "Prosíme o šetrné zaobchádzanie, aby kniha poslúžila aj ďalším žiakom.",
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
