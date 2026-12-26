import { Button, Section, Text } from "@react-email/components";
import {
  CalloutBox,
  SpstEmailLayout,
  StatusBadge,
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
      preview={`Nový tiket ${ticketCode} v SPST Knižnici`}
      myLibraryUrl={ticketsUrl}
      secondaryLabel="Tikety v správe"
      accentColor={s.colors.accent}
      footerNote="Hlásenie chyby z webu SPST Knižnice. Odpoveď pošlite na e-mail nahlasovateľa."
    >
      <StatusBadge label="Nový tiket" tone="accent" />
      <Text style={s.greeting}>Ahoj admin,</Text>
      <Text style={s.title}>Niekto nahlásil chybu v knižnici</Text>
      <Text style={s.body}>
        Na webe pribudol tiket {ticketCode}. Skontrolujte popis a stav v
        administrácii.
      </Text>

      <Section style={{ ...s.meta, padding: "14px 16px" }}>
        <Text style={s.metaLabel}>Tiket</Text>
        <Text style={s.metaValue}>{ticketCode}</Text>
        <Text style={{ ...s.metaLabel, marginTop: "10px" }}>Typ</Text>
        <Text style={s.metaValue}>{kindLabel}</Text>
        <Text style={{ ...s.metaLabel, marginTop: "10px" }}>Od</Text>
        <Text style={s.metaValue}>
          {reporterName} · {reporterEmail}
        </Text>
        <Text style={{ ...s.metaLabel, marginTop: "10px" }}>Stránka</Text>
        <Text style={s.metaValue}>{pagePath}</Text>
      </Section>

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
            fontFamily: "ui-sans-serif, system-ui, sans-serif",
            fontSize: "14px",
            lineHeight: "1.55",
          }}
        >
          {messageText}
        </Text>
      </Section>

      <CalloutBox
        title="Ďalší krok"
        tone="accent"
        items={[
          "Otvorte zoznam tiketov v admin paneli a označte stav.",
          "Ak treba, odpovedzte nahlasovateľovi na uvedený e-mail.",
        ]}
      />

      <Button href={ticketsUrl} style={s.cta}>
        Otvoriť tikety
      </Button>
    </SpstEmailLayout>
  );
}
