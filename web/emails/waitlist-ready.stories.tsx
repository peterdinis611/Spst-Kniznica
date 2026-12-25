import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmailPreview } from "../.storybook/email-preview";
import WaitlistReady from "./WaitlistReady";

const meta = {
  title: "Emails/WaitlistReady",
  component: WaitlistReady,
  tags: ["autodocs"],
  args: {
    borrowerName: "Petra Čitateľová",
    bookTitle: "Process",
    dueDate: "28. 12. 2026",
    myLibraryUrl: "https://kniznica.spst.sk/library",
  },
  render: (args) => (
    <EmailPreview cacheKey={JSON.stringify(args)} email={<WaitlistReady {...args} />} />
  ),
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof WaitlistReady>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
