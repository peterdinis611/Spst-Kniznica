import { Button, Column, Row, Section, Text } from "@react-email/components";
import {
  CalloutBox,
  SpstEmailLayout,
  StatusBadge,
  StepList,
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
      preview={`Týždenný prehľad: ${overdueCount} výpožičiek po termíne. Stav k ${generatedAt}.`}
      myLibraryUrl={deskUrl}
      secondaryLabel="Denná tabuľa"
      accentColor={s.colors.amber}
      kicker="Interný report · Personál"
      footerNote="Interný týždenný digest pre personál SPST Knižnice. Neposielajte ho žiakom."
    >
      <StatusBadge label="Interný report · Personál" tone="amber" />
      <Text style={s.greeting}>Ahoj {staffName},</Text>
      <Text style={s.title}>Výpožičky po termíne — týždenný prehľad</Text>
      <Text style={s.body}>
        Automatický prehľad otvorených výpožičiek po lehote vrátenia. Použite ho
        na dohľadanie titulov, kontaktovanie čitateľov a uvoľnenie kníh pre
        ďalších záujemcov. Vygenerované {generatedAt}.
      </Text>

      <Section
        style={{
          margin: "18px 0 0",
          padding: "14px 16px",
          backgroundColor: "#f6f2e8",
          border: `1px solid ${s.colors.rule}`,
          fontFamily:
            '"Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif',
        }}
      >
        <Row style={{ borderBottom: `1px solid ${s.colors.ruleLight}`, paddingBottom: "10px" }}>
          <Column>
            <Text style={s.metaLabel}>Počet po termíne</Text>
            <Text
              style={{
                margin: "2px 0 0",
                fontSize: "22px",
                fontWeight: 700,
                color: s.colors.amber,
                lineHeight: "1.2",
              }}
            >
              {overdueCount}
            </Text>
          </Column>
          <Column align="right">
            <Text style={s.metaLabel}>Stav ku dňu</Text>
            <Text style={{ ...s.metaValue, margin: "4px 0 0" }}>
              {generatedAt}
            </Text>
          </Column>
        </Row>

        <Text style={{ ...s.metaLabel, marginTop: "12px", marginBottom: "6px" }}>
          Zoznam výpožičiek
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
          {rowsText}
        </Text>
      </Section>

      <StepList
        title="Odporúčaný postup"
        tone="amber"
        steps={[
          {
            n: "1",
            text: "Overte na pulte, či niektoré tituly neboli vrátené bez záznamu v systéme.",
          },
          {
            n: "2",
            text: "V dennej tabuli označte vrátenie, predĺženie alebo kontaktujte čitateľa.",
          },
          {
            n: "3",
            text: "Ak na titul čaká ďalší záujemca, po vrátení skontrolujte waitlist a pripravenú rezerváciu.",
          },
        ]}
      />

      <CalloutBox
        title="Na čo si dať pozor"
        tone="amber"
        items={[
          "Dlhodobo nevrátené tituly blokujú ďalšie rezervácie daného čitateľa.",
          "Pri opakovanom meškaní evidujte poznámku k výpožičke v dennej tabuli.",
          "Tento e-mail je interný — zoznam obsahuje mená čitateľov.",
        ]}
      />

      <Button href={deskUrl} style={s.cta}>
        Otvoriť dennú tabuľu
      </Button>
    </SpstEmailLayout>
  );
}
