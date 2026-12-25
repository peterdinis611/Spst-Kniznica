import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmailPreview } from "../.storybook/email-preview";
import LoanReturned from "./LoanReturned";

const meta = {
  title: "Emails/LoanReturned",
  component: LoanReturned,
  tags: ["autodocs"],
  args: {
    borrowerName: "Petra Čitateľová",
    bookTitle: "1984",
    returnedAt: "25. 12. 2026",
    catalogUrl: "https://kniznica.spst.sk/books",
  },
  render: (args) => (
    <EmailPreview cacheKey={JSON.stringify(args)} email={<LoanReturned {...args} />} />
  ),
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof LoanReturned>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
