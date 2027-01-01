import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmailPreview } from "../.storybook/email-preview";
import OpsAlert from "./OpsAlert";

const meta = {
  title: "Emails/OpsAlert",
  component: OpsAlert,
  tags: ["autodocs"],
  args: {
    reason: "RoleService je Unhealthy dlhšie ako prah.",
    summaryText:
      "RoleService · Unhealthy\nGateway · Healthy\nChyby za 24 h: 7",
    alertsUrl: "https://kniznica.spst.sk/admin#/tools/alerts",
  },
  render: (args) => (
    <EmailPreview cacheKey={JSON.stringify(args)} email={<OpsAlert {...args} />} />
  ),
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof OpsAlert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WatchdogManualRestart: Story = {
  args: {
    reason:
      "Automatický reštart watchdog: po pokuse o reštart (book) stále nedostupné: book, gateway.",
    summaryText: "critical: BookService · Unhealthy",
    manualRestartDisplay: "block",
    manualRestartUrl:
      "https://kniznica.spst.sk/admin#/tools/health?restart=book%2Cgateway",
    manualRestartServices: "book, gateway",
  },
};
