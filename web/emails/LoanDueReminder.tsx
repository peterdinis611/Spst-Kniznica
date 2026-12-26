import { Button, Link, Text } from "@react-email/components";
import {
  CalloutBox,
  InfoCard,
  InfoRow,
  SpstEmailLayout,
  StatusBadge,
  emailStyles as s } from "./_components/SpstEmailLayout";

export type LoanDueReminderProps = {
  borrowerName?: string;
  bookTitle?: string;
  dueDate?: string;
  myLibraryUrl?: string;
  catalogUrl?: string;
};

export default function LoanDueReminder({
  borrowerName = "{{BorrowerName}}",
  bookTitle = "{{BookTitle}}",
  dueDate = "{{DueDate}}",
  myLibraryUrl = "{{MyLibraryUrl}}",
  catalogUrl = "{{CatalogUrl}}",
}: LoanDueReminderProps) {
  return (
    <SpstEmailLayout
      preview={`Pripomienka: vráť „${bookTitle}“ do ${dueDate}`}
      myLibraryUrl={myLibraryUrl}
      catalogUrl={catalogUrl}
      accentColor={s.colors.amber}
    >
      <StatusBadge label="Pripomienka termínu" tone="amber" />
      <Text style={s.greeting}>Ahoj {borrowerName},</Text>
      <Text style={s.title}>Blíži sa termín vrátenia knihy</Text>
      <Text style={s.body}>
        Pripomíname ti blížiaci sa termín vrátenia vypožičaného titulu. Ak
        knihu ešte potrebuješ, môžeš v Mojej knižnici požiadať o predĺženie
        (pokiaľ na ňu nečaká ďalší záujemca).
      </Text>

      <InfoCard>
        <InfoRow label="Titul" value={bookTitle} />
        <InfoRow label="Vrátiť do" value={dueDate} highlight />
        <InfoRow label="Miesto vrátenia" value="Knižnica SPŠT · Komenského 5" last />
      </InfoCard>

      <CalloutBox
        title="Možnosti vybavenia"
        tone="amber"
        items={[
          "Knihu vráť osobne v knižnici SPST do uvedeného dátumu.",
          "Online predĺženie nájdeš v detaile výpožičky v Mojej knižnici.",
          "Pri včasnom vrátení sa vyhneš blokácii ďalších rezervácií.",
        ]}
      />

      <Button href={myLibraryUrl} style={s.cta}>
        Spravovať výpožičku
      </Button>
      <Link href={catalogUrl} style={s.secondaryLink}>
        Prehliadať katalóg
      </Link>
    </SpstEmailLayout>
  );
}
