import React from "react";
import { Button, Section, Text } from "@react-email/components";
import {
  SpstEmailLayout,
  emailStyles as s,
} from "./_components/SpstEmailLayout";

export type StaffOverdueDigestProps = {
  staffName?: string;
  overdueCount?: string;
  rowsText?: string;
  deskUrl?: string;
  generatedAt?: string;
};

export default function StaffOverdueDigest({
  staffName = "{{StaffName}}",
  overdueCount = "{{OverdueCount}}",
  rowsText = "{{RowsText}}",
  deskUrl = "{{DeskUrl}}",
  generatedAt = "{{GeneratedAt}}",
}: StaffOverdueDigestProps) {
  return (
    <SpstEmailLayout
      preview={`Týždenný prehľad: ${overdueCount} výpožičiek po termíne`}
      myLibraryUrl={deskUrl}
    >
      <Text style={s.greeting}>Ahoj {staffName},</Text>
      <Text style={s.title}>Žiaci po termíne — týždenný digest</Text>
      <Text style={s.body}>
        Prehľad otvorených výpožičiek po termíne pre personál knižnice. Stav k{" "}
        {generatedAt}.
      </Text>
      <Section style={s.meta}>
        <Text style={s.metaLabel}>Po termíne</Text>
        <Text style={s.metaValue}>{overdueCount}</Text>
        <Text style={s.metaLabel}>Zoznam</Text>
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
          {rowsText}
        </Text>
      </Section>
      <Button href={deskUrl} style={s.cta}>
        Otvoriť dennú tabuľu
      </Button>
    </SpstEmailLayout>
  );
}
