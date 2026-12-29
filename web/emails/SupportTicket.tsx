import { Button, Section, Text } from "@react-email/components";
import {
  CalloutBox,
  InfoCard,
  InfoRow,
  SpstEmailLayout,
  StatusBadge,
  StepList,
  emailStyles as s,
} from "./_components/SpstEmailLayout";

export type SupportTicketProps = {
  ticketCode?: string;
  kindLabel?: string;
  reporterName?: string;
  reporterEmail?: string;
  pagePath?: string;
  messageText?: string;
  ticketsUrl?: string;
};

export default function SupportTicket({
  ticketCode = "{{TicketCode}}",
  kindLabel = "{{KindLabel}}",
  reporterName = "{{ReporterName}}",
  reporterEmail = "{{ReporterEmail}}",
  pagePath = "{{PagePath}}",
  messageText = "{{MessageText}}",
  ticketsUrl = "{{TicketsUrl}}",
}: SupportTicketProps) {
  return (
    <SpstEmailLayout
      preview={`Nový tiket ${ticketCode}: ${kindLabel}. Nahlasovateľ čaká na kontrolu.`}
      myLibraryUrl={ticketsUrl}
      secondaryLabel="Tikety v správe"
      accentColor={s.colors.accent}
      kicker="Podpora · Admin"
      footerNote="Hlásenie chyby z webu SPST Knižnice. Odpoveď pošlite na e-mail nahlasovateľa."
    >
      <StatusBadge label="Nový tiket" tone="accent" />
      <Text style={s.greeting}>Ahoj admin,</Text>
      <Text style={s.title}>Niekto nahlásil chybu v knižnici</Text>
      <Text style={s.body}>
        Na webe pribudol tiket {ticketCode}. Skontrolujte popis, stránku a stav v
        administrácii. Nahlasovateľovi odpovedzte na uvedený e-mail, ak treba
        doplniť údaje alebo potvrdiť opravu.
      </Text>

      <InfoCard>
        <InfoRow label="Tiket" value={ticketCode} />
        <InfoRow label="Typ" value={kindLabel} />
        <InfoRow label="Od" value={`${reporterName} · ${reporterEmail}`} />
        <InfoRow label="Stránka" value={pagePath} last />
      </InfoCard>

      <Section style={{ ...s.meta, padding: "14px 16px" }}>
        <Text style={{ ...s.metaLabel, marginBottom: "6px" }}>Popis</Text>
        <Text
          style={{
            margin: 0,
            padding: "10px 12px",
            backgroundColor: s.colors.panel,
            border: `1px solid ${s.colors.ruleLight}`,
            color: s.colors.ink,
            whiteSpace: "pre-wrap",
            fontFamily:
              '"Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif',
            fontSize: "14px",
            lineHeight: "1.55",
          }}
        >
          {messageText}
        </Text>
      </Section>

      <StepList
        title="Ďalší krok"
        tone="accent"
        steps={[
          {
            n: "1",
            text: "Otvorte zoznam tiketov v admin paneli a nastavte stav na rieši sa.",
          },
          {
            n: "2",
            text: "Zreprodukujte chybu na uvedenej stránke. Ak ide o katalóg, overte aj gateway a BookService.",
          },
          {
            n: "3",
            text: "Po oprave tiket uzavrite a nahlasovateľovi pošlite krátku odpoveď.",
          },
        ]}
      />

      <CalloutBox
        title="Čo ešte skontrolovať"
        tone="accent"
        items={[
          "Či sa tiket netýka prihlásenia, rezervácie alebo prázdneho katalógu.",
          "Či už rovnaký problém nehlásil niekto iný v posledných hodinách.",
          "Či netreba pridať internú poznámku pre ďalšieho admina.",
        ]}
      />

      <Button href={ticketsUrl} style={s.cta}>
        Otvoriť tikety
      </Button>
    </SpstEmailLayout>
  );
}
