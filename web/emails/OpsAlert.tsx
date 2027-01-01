import { Button, Section, Text } from "@react-email/components";
import {
  CalloutBox,
  SpstEmailLayout,
  StatusBadge,
  StepList,
  emailStyles as s,
} from "./_components/SpstEmailLayout";

export type OpsAlertProps = {
  reason?: string;
  summaryText?: string;
  alertsUrl?: string;
  manualRestartDisplay?: string;
  manualRestartUrl?: string;
  manualRestartServices?: string;
};

export default function OpsAlert({
  reason = "{{Reason}}",
  summaryText = "{{SummaryText}}",
  alertsUrl = "{{AlertsUrl}}",
  manualRestartDisplay = "{{ManualRestartDisplay}}",
  manualRestartUrl = "{{ManualRestartUrl}}",
  manualRestartServices = "{{ManualRestartServices}}",
}: OpsAlertProps) {
  return (
    <SpstEmailLayout
      preview={`Prevádzková chyba: ${reason}`}
      myLibraryUrl={alertsUrl}
      secondaryLabel="Prevádzkové alerty"
      accentColor={s.colors.danger}
      kicker="Monitoring · Admin"
      footerNote="Automatické prevádzkové upozornenie z monitoringu SPST Knižnice."
    >
      <StatusBadge label="Prevádzkový alert" tone="danger" />
      <Text style={s.greeting}>Ahoj admin,</Text>
      <Text style={s.title}>Automatické upozornenie na prevádzkovú chybu</Text>
      <Text style={s.body}>
        Monitoring zachytil udalosť, ktorá si vyžaduje kontrolu. Nižšie je dôvod,
        diagnostický prehľad a odporúčaný postup. Alert ostáva otvorený, kým ho
        v administrácii neoznačíte ako vyriešený.
      </Text>

      <Section
        style={{
          margin: "14px 0 0",
          padding: "12px 14px",
          backgroundColor: s.colors.dangerSoft,
          border: "1px solid #f0b9b5",
          borderLeft: `4px solid ${s.colors.danger}`,
          fontFamily:
            '"Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif',
        }}
      >
        <Text
          style={{
            margin: "0 0 4px",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: s.colors.danger,
          }}
        >
          Dôvod upozornenia
        </Text>
        <Text
          style={{
            margin: 0,
            fontSize: "14px",
            lineHeight: "1.5",
            fontWeight: 600,
            color: s.colors.ink,
          }}
        >
          {reason}
        </Text>
      </Section>

      <Section style={{ ...s.meta, padding: "14px 16px" }}>
        <Text style={{ ...s.metaLabel, marginBottom: "6px" }}>
          Diagnostický prehľad
        </Text>
        <Text
          style={{
            margin: 0,
            padding: "10px 12px",
            backgroundColor: s.colors.panel,
            border: `1px solid ${s.colors.ruleLight}`,
            color: s.colors.ink,
            whiteSpace: "pre-wrap",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: "12px",
            lineHeight: "1.55",
          }}
        >
          {summaryText}
        </Text>
      </Section>

      <StepList
        title="Odporúčaná kontrola"
        tone="danger"
        steps={[
          {
            n: "1",
            text: "Otvorte prevádzkové alerty a overte, či ide o jednorazový výpadok alebo opakovanú chybu.",
          },
          {
            n: "2",
            text: "Skontrolujte stav mikroslužieb, logy a dostupnosť databázy, Redis a front správ.",
          },
          {
            n: "3",
            text: "Po oprave označte alert ako vyriešený, aby sa rovnaké upozornenie zbytočne neopakovalo.",
          },
        ]}
      />

      <CalloutBox
        title="Kontrolný zoznam"
        tone="danger"
        items={[
          "Gateway a katalóg musia ostať dostupné aj počas čiastočného výpadku.",
          "Ak padá cache alebo fronta, skontrolujte Docker, Redis, RabbitMQ a Kafka.",
          "Pri podozrení na bezpečnostný incident obmedzte verejný prístup a overte tajomstvá.",
        ]}
      />

      <Button
        href={alertsUrl}
        style={{
          ...s.cta,
          backgroundColor: s.colors.danger,
        }}
      >
        Otvoriť prevádzkové alerty
      </Button>

      <Section style={{ marginTop: 14, display: manualRestartDisplay }}>
        <Text
          style={{
            ...s.body,
            margin: "0 0 10px",
            fontSize: "14px",
            color: s.colors.mute,
          }}
        >
          Automatický reštart nestačil. Na serveri reštartuj konkrétne služby (
          {manualRestartServices}) podľa postupu v admin rozhraní.
        </Text>
        <Button
          href={manualRestartUrl}
          style={{
            ...s.cta,
            backgroundColor: s.colors.ink,
          }}
        >
          Manuálny reštart služieb
        </Button>
      </Section>
    </SpstEmailLayout>
  );
}
