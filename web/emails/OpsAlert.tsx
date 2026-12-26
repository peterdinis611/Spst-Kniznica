import { Button, Section, Text } from "@react-email/components";
import {
  CalloutBox,
  SpstEmailLayout,
  StatusBadge,
  emailStyles as s } from "./_components/SpstEmailLayout";

export type OpsAlertProps = {
  reason?: string;
  summaryText?: string;
  alertsUrl?: string;
};

export default function OpsAlert({
  reason = "{{Reason}}",
  summaryText = "{{SummaryText}}",
  alertsUrl = "{{AlertsUrl}}",
}: OpsAlertProps) {
  return (
    <SpstEmailLayout
      preview="Prevádzková chyba v SPST Knižnici"
      myLibraryUrl={alertsUrl}
      secondaryLabel="Prevádzkové alerty"
      accentColor={s.colors.danger}
      footerNote="Automatické prevádzkové upozornenie z monitoringu SPST Knižnice."
    >
      <StatusBadge label="Prevádzkový alert" tone="danger" />
      <Text style={s.greeting}>Ahoj admin,</Text>
      <Text style={s.title}>Automatické upozornenie na prevádzkovú chybu</Text>
      <Text style={s.body}>
        Systém zachytil udalosť, ktorá si vyžaduje kontrolu administrátora:
      </Text>

      <Section
        style={{
          margin: "14px 0 0",
          padding: "12px 14px",
          backgroundColor: s.colors.dangerSoft,
          border: "1px solid #f0b9b5",
          borderLeft: `4px solid ${s.colors.danger}`,
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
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

      <CalloutBox
        title="Odporúčaná kontrola"
        tone="danger"
        items={[
          "Skontrolujte stav dotknutých mikroslužieb a logy v Admin paneli.",
          "Overte dostupnosť databázy, Redis cache a fronty správ (RabbitMQ / Kafka).",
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
    </SpstEmailLayout>
  );
}
