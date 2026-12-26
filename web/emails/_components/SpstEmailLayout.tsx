import {
  Body,
  Column,
  Container,
  Head,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Text } from "@react-email/components";
import type { CSSProperties, ReactNode } from "react";

const colors = {
  ink: "#1a2418",
  paper: "#f3efe6",
  paperDeep: "#ebe4d5",
  panel: "#fffdf8",
  forest: "#2f4f3a",
  forestSoft: "#e9f0eb",
  accent: "#c45c26",
  accentSoft: "#fbf0e8",
  amber: "#9a4b12",
  amberSoft: "#fef4e6",
  danger: "#b42318",
  dangerSoft: "#fef0ef",
  mute: "#5c6758",
  rule: "#d4cbb8",
  ruleLight: "#e7e0d2",
};

export type BadgeTone = "forest" | "accent" | "amber" | "danger";

const badgeTones: Record<BadgeTone, { bg: string; fg: string; border: string }> = {
  forest: { bg: colors.forestSoft, fg: colors.forest, border: "#bfd1c5" },
  accent: { bg: colors.accentSoft, fg: colors.accent, border: "#ecc6b0" },
  amber: { bg: colors.amberSoft, fg: colors.amber, border: "#f1cfa0" },
  danger: { bg: colors.dangerSoft, fg: colors.danger, border: "#f0b9b5" },
};

type SpstEmailLayoutProps = {
  preview: string;
  children: ReactNode;
  catalogUrl?: string;
  myLibraryUrl?: string;
  secondaryLabel?: string;
  accentColor?: string;
  footerNote?: string;
};

/** Editorial school-library chrome — web-safe type, table-safe inline styles, no scripts. */
export function SpstEmailLayout({
  preview,
  children,
  catalogUrl = "{{CatalogUrl}}",
  myLibraryUrl = "{{MyLibraryUrl}}",
  secondaryLabel = "Moja knižnica",
  accentColor = colors.accent,
  footerNote = "Automatická správa zo školského knižničného systému SPST Knižnica.",
}: SpstEmailLayoutProps) {
  return (
    <Html lang="sk">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={body}>
        <Container style={shell}>
          <Section style={masthead}>
            <Row>
              <Column>
                <Text style={brand}>SPST Knižnica</Text>
                <Text style={tagline}>Školský katalóg · Bardejov</Text>
              </Column>
              <Column align="right" style={mastheadRight}>
                <Text style={mastheadChip}>SPŠT · Komenského 5</Text>
              </Column>
            </Row>
          </Section>

          <Section
            style={{
              ...panel,
              borderTop: `4px solid ${accentColor}`,
            }}
          >
            {children}
          </Section>

          <Hr style={hr} />

          <Section style={footerWrap}>
            <Text style={footer}>
              <Link href={catalogUrl} style={footerLink}>
                Katalóg
              </Link>
              {" · "}
              <Link href={myLibraryUrl} style={footerLink}>
                {secondaryLabel}
              </Link>
            </Text>
            <Text style={footerMute}>
              Stredná priemyselná škola technická, Komenského 5, Bardejov
            </Text>
            <Text style={footerSubtle}>{footerNote}</Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export function StatusBadge({
  label,
  tone = "forest",
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const palette = badgeTones[tone];
  return (
    <Text
      style={{
        display: "inline-block",
        margin: "0 0 14px",
        padding: "4px 10px",
        backgroundColor: palette.bg,
        color: palette.fg,
        border: `1px solid ${palette.border}`,
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
        fontSize: "11px",
        lineHeight: "1.4",
        fontWeight: 700,
        letterSpacing: "0.07em",
        textTransform: "uppercase",
      }}
    >
      {label}
    </Text>
  );
}

export function InfoCard({ children }: { children: ReactNode }) {
  return <Section style={emailStyles.meta}>{children}</Section>;
}

export function InfoRow({
  label,
  value,
  last = false,
  highlight = false,
}: {
  label: string;
  value: string;
  last?: boolean;
  highlight?: boolean;
}) {
  return (
    <Row
      style={{
        borderBottom: last ? "none" : `1px solid ${colors.ruleLight}`,
      }}
    >
      <Column style={infoLabelCol}>
        <Text style={emailStyles.metaLabel}>{label}</Text>
      </Column>
      <Column style={infoValueCol} align="right">
        <Text
          style={{
            ...emailStyles.metaValue,
            margin: 0,
            color: highlight ? colors.accent : colors.ink,
          }}
        >
          {value}
        </Text>
      </Column>
    </Row>
  );
}

export function CalloutBox({
  title,
  items,
  tone = "forest",
}: {
  title: string;
  items: string[];
  tone?: BadgeTone;
}) {
  const palette = badgeTones[tone];
  return (
    <Section
      style={{
        margin: "18px 0 0",
        padding: "14px 16px",
        backgroundColor: palette.bg,
        borderLeft: `3px solid ${palette.fg}`,
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
      }}
    >
      <Text
        style={{
          margin: "0 0 8px",
          fontSize: "12px",
          fontWeight: 700,
          letterSpacing: "0.05em",
          textTransform: "uppercase",
          color: palette.fg,
        }}
      >
        {title}
      </Text>
      {items.map((item, idx) => (
        <Text
          key={idx}
          style={{
            margin: idx === items.length - 1 ? 0 : "0 0 5px",
            fontSize: "13px",
            lineHeight: "1.5",
            color: colors.ink,
          }}
        >
          • {item}
        </Text>
      ))}
    </Section>
  );
}

const body: CSSProperties = {
  backgroundColor: colors.paper,
  fontFamily: 'Georgia, "Times New Roman", Times, serif',
  margin: 0,
  padding: "32px 12px",
  color: colors.ink,
};

const shell: CSSProperties = {
  maxWidth: "600px",
  margin: "0 auto",
};

const masthead: CSSProperties = {
  padding: "6px 4px 18px",
};

const mastheadRight: CSSProperties = {
  verticalAlign: "bottom",
};

const mastheadChip: CSSProperties = {
  margin: 0,
  fontSize: "11px",
  lineHeight: "1.4",
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: colors.mute,
  fontFamily:
    'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
};

const brand: CSSProperties = {
  margin: 0,
  fontSize: "28px",
  lineHeight: "1.15",
  letterSpacing: "-0.02em",
  color: colors.forest,
  fontWeight: 700,
};

const tagline: CSSProperties = {
  margin: "5px 0 0",
  fontSize: "12px",
  letterSpacing: "0.09em",
  textTransform: "uppercase",
  color: colors.mute,
  fontFamily:
    'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
};

const panel: CSSProperties = {
  backgroundColor: colors.panel,
  border: `1px solid ${colors.rule}`,
  padding: "28px 26px",
};

const infoLabelCol: CSSProperties = {
  width: "36%",
  padding: "9px 8px 9px 0",
  verticalAlign: "top",
};

const infoValueCol: CSSProperties = {
  width: "64%",
  padding: "9px 0 9px 8px",
  verticalAlign: "top",
};

const hr: CSSProperties = {
  borderColor: colors.rule,
  borderTop: `1px solid ${colors.rule}`,
  margin: "24px 0 16px",
};

const footerWrap: CSSProperties = {
  padding: "0 4px",
};

const footer: CSSProperties = {
  margin: 0,
  fontSize: "13px",
  fontFamily:
    'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  color: colors.mute,
};

const footerLink: CSSProperties = {
  color: colors.forest,
  textDecoration: "underline",
};

const footerMute: CSSProperties = {
  margin: "8px 0 0",
  fontSize: "12px",
  color: colors.mute,
  fontFamily:
    'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
};

const footerSubtle: CSSProperties = {
  margin: "4px 0 0",
  fontSize: "11px",
  color: "#7a8476",
  fontFamily:
    'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
};

export const emailStyles = {
  colors,
  greeting: {
    margin: "0 0 10px",
    fontSize: "15px",
    lineHeight: "1.5",
    color: colors.mute,
  } satisfies CSSProperties,
  title: {
    margin: "0 0 12px",
    fontSize: "24px",
    lineHeight: "1.22",
    color: colors.ink,
    fontWeight: 700,
    letterSpacing: "-0.01em",
  } satisfies CSSProperties,
  body: {
    margin: "0 0 12px",
    fontSize: "15px",
    lineHeight: "1.6",
    color: colors.ink,
  } satisfies CSSProperties,
  meta: {
    margin: "18px 0 0",
    padding: "8px 16px",
    backgroundColor: "#f6f2e8",
    border: `1px solid ${colors.rule}`,
    fontSize: "14px",
    lineHeight: "1.5",
    fontFamily:
      'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  } satisfies CSSProperties,
  metaLabel: {
    color: colors.mute,
    fontSize: "11px",
    letterSpacing: "0.06em",
    textTransform: "uppercase" as const,
    margin: 0,
    lineHeight: "1.4",
  } satisfies CSSProperties,
  metaValue: {
    margin: "0 0 10px",
    color: colors.ink,
    fontSize: "14px",
    lineHeight: "1.4",
    fontWeight: 600,
  } satisfies CSSProperties,
  cta: {
    display: "inline-block",
    marginTop: "22px",
    backgroundColor: colors.forest,
    color: "#f7f3ea",
    padding: "12px 20px",
    textDecoration: "none",
    fontFamily:
      'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
    fontSize: "14px",
    fontWeight: 600,
  } satisfies CSSProperties,
  secondaryLink: {
    display: "inline-block",
    marginTop: "14px",
    marginLeft: "16px",
    color: colors.forest,
    fontFamily:
      'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
    fontSize: "13px",
    fontWeight: 600,
    textDecoration: "underline",
  } satisfies CSSProperties,
};
