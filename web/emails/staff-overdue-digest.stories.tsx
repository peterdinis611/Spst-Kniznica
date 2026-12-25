import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmailPreview } from "../.storybook/email-preview";
import StaffOverdueDigest from "./StaffOverdueDigest";

const meta = {
  title: "Emails/StaffOverdueDigest",
  component: StaffOverdueDigest,
  tags: ["autodocs"],
  args: {
    staffName: "Ján Knižník",
    overdueCount: "3",
    rowsText:
      "Eva Dlžníková · Process · 22. 12. 2026\nMartin Žiak · 1984 · 20. 12. 2026\nPetra Čitateľová · Malý princ · 18. 12. 2026",
    deskUrl: "https://kniznica.spst.sk/desk",
    generatedAt: "25. 12. 2026 08:00",
  },
  render: (args) => (
    <EmailPreview
      cacheKey={JSON.stringify(args)}
      email={<StaffOverdueDigest {...args} />}
    />
  ),
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof StaffOverdueDigest>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
