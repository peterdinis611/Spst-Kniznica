import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmailPreview } from "../.storybook/email-preview";
import LoanDueReminder from "./LoanDueReminder";

const meta = {
  title: "Emails/LoanDueReminder",
  component: LoanDueReminder,
  tags: ["autodocs"],
  args: {
    borrowerName: "Petra Čitateľová",
    bookTitle: "Malý princ",
    dueDate: "27. 12. 2026",
    myLibraryUrl: "https://kniznica.spst.sk/library",
  },
  render: (args) => (
    <EmailPreview
      cacheKey={JSON.stringify(args)}
      email={<LoanDueReminder {...args} />}
    />
  ),
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof LoanDueReminder>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
