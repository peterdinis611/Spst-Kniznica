import React from "react";
import { Button, Section, Text } from "@react-email/components";
import {
  SpstEmailLayout,
  emailStyles as s,
} from "./_components/SpstEmailLayout";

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
    >
      <Text style={s.greeting}>Ahoj admin,</Text>
      <Text style={s.title}>Automatické upozornenie na chybu</Text>
      <Text style={s.body}>{reason}</Text>
      <Section style={s.meta}>
        <Text style={s.metaLabel}>Prehľad</Text>
        <Text
          style={{
            ...s.metaValue,
            marginBottom: 0,
            whiteSpace: "pre-wrap",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: "12px",
            lineHeight: "1.5",
          }}
        >
          {summaryText}
        </Text>
      </Section>
      <Button href={alertsUrl} style={s.cta}>
        Otvoriť prevádzkové alerty
      </Button>
    </SpstEmailLayout>
  );
}
