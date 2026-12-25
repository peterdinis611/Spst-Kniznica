import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmailPreview } from "../.storybook/email-preview";
import LoanBorrowed from "./LoanBorrowed";

const meta = {
  title: "Emails/LoanBorrowed",
  component: LoanBorrowed,
  tags: ["autodocs"],
  args: {
    borrowerName: "Petra Čitateľová",
    bookTitle: "1984",
    dueDate: "8. 1. 2027",
    borrowedAt: "25. 12. 2026",
    myLibraryUrl: "https://kniznica.spst.sk/library",
  },
  render: (args) => (
    <EmailPreview cacheKey={JSON.stringify(args)} email={<LoanBorrowed {...args} />} />
  ),
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof LoanBorrowed>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
