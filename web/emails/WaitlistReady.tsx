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
      preview={`Pripravené na vyzdvihnutie: ${bookTitle}. Rezervácia platí do ${dueDate}.`}
      myLibraryUrl={myLibraryUrl}
      catalogUrl={catalogUrl}
      accentColor={s.colors.accent}
    >
      <StatusBadge label="Rezervácia pripravená" tone="accent" />
      <Text style={s.greeting}>Ahoj {borrowerName},</Text>
      <Text style={s.title}>Kniha z čakacieho zoznamu je pripravená</Text>
      <Text style={s.body}>
        Titul, na ktorý si čakal / čakala, sa uvoľnil a je pre teba odložený na
        pulte knižnice SPST. Vyzdvihni si ho do uvedeného termínu. Ak neprídeš,
        rezervácia automaticky prepadne ďalšiemu záujemcovi v poradí.
      </Text>

      <InfoCard>
        <InfoRow label="Titul" value={bookTitle} />
        <InfoRow label="Vyzdvihnúť do" value={dueDate} highlight />
        <InfoRow label="Miesto" value={libraryFacts.place} />
        <InfoRow label="Otváracie hodiny" value={libraryFacts.hours} last />
      </InfoCard>

      <StepList
        title="Ako vyzdvihnúť knihu"
        tone="accent"
        steps={[
          {
            n: "1",
            text: "Príď do knižnice SPST počas otváracích hodín, ideálne pred koncom rezervačnej lehoty.",
          },
          {
            n: "2",
            text: "Nahlás svoje meno alebo ukáž aktívnu rezerváciu v Mojej knižnici.",
          },
          {
            n: "3",
            text: "Po vydaní ti začne plynúť štandardná výpožičná lehota a príde potvrdzujúci e-mail.",
          },
        ]}
      />

      <CalloutBox
        title="Ak nestihneš prísť"
        tone="accent"
        items={[
          "Rezerváciu môžeš zrušiť v Mojej knižnici, aby kniha išla ďalšiemu v rade.",
          "Po prepadnutí môžeš titul znova rezervovať alebo sa zaradiť do čakacieho zoznamu.",
          "Vyzdvihnutie prebieha len osobne na školskom výpožičnom pulte.",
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
