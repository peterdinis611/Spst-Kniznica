import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmailPreview } from "../.storybook/email-preview";
import SupportTicket from "./SupportTicket";

const meta = {
  title: "Emails/SupportTicket",
  component: SupportTicket,
  tags: ["autodocs"],
  args: {
    ticketCode: "T-A1B2C3",
    kindLabel: "Chyba v aplikácii",
    reporterName: "Jana Kováčová",
    reporterEmail: "jana@spst.sk",
    pagePath: "/books",
    messageText: "Po vyhľadaní ISBN sa katalóg zasekne a nič nenačíta.",
    ticketsUrl: "https://kniznica.spst.sk/admin#/tools/tickets",
  },
  render: (args) => (
    <EmailPreview
      cacheKey={JSON.stringify(args)}
      email={<SupportTicket {...args} />}
    />
  ),
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof SupportTicket>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
