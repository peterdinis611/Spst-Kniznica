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
      preview={`Pripomienka: vráť „${bookTitle}“ do ${dueDate}. Predĺženie vybavíš v Mojej knižnici.`}
      myLibraryUrl={myLibraryUrl}
      catalogUrl={catalogUrl}
      accentColor={s.colors.amber}
    >
      <StatusBadge label="Pripomienka termínu" tone="amber" />
      <Text style={s.greeting}>Ahoj {borrowerName},</Text>
      <Text style={s.title}>Blíži sa termín vrátenia knihy</Text>
      <Text style={s.body}>
        Pripomíname ti blížiaci sa termín vrátenia vypožičaného titulu. Ak knihu
        ešte potrebuješ, požiadaj o predĺženie v Mojej knižnici skôr, než lehota
        vyprší — a len vtedy, keď na titul nečaká ďalší záujemca.
      </Text>

      <InfoCard>
        <InfoRow label="Titul" value={bookTitle} />
        <InfoRow label="Vrátiť do" value={dueDate} highlight />
        <InfoRow label="Miesto vrátenia" value={libraryFacts.place} />
        <InfoRow label="Otváracie hodiny" value={libraryFacts.hours} last />
      </InfoCard>

      <StepList
        title="Čo môžeš urobiť teraz"
        tone="amber"
        steps={[
          {
            n: "1",
            text: "Ak si dočítal / dočítala, prines knihu na pult knižnice do uvedeného dátumu.",
          },
          {
            n: "2",
            text: "Ak potrebuješ viac času, otvor detail výpožičky v Mojej knižnici a požiadaj o predĺženie.",
          },
          {
            n: "3",
            text: "Ak termín nestihneš, ozvi sa knižníkovi. Po lehote sa môžu zablokovať ďalšie rezervácie.",
          },
        ]}
      />

      <CalloutBox
        title="Prečo je termín dôležitý"
        tone="amber"
        items={[
          "Na obľúbené tituly často čakajú ďalší žiaci v rade.",
          "Včasné vrátenie alebo predĺženie ťa ochráni pred obmedzením výpožičiek.",
          "Knihu odovzdaj osobne — schránka ani trieda nie sú náhradou pultu.",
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
