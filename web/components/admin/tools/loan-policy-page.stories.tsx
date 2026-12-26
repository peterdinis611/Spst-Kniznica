import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleLoanPolicy } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { LoanPolicyPage } from "./LoanPolicyPage";

const meta = {
  title: "Admin/Tools/LoanPolicyPage",
  component: LoanPolicyPage,
  tags: ["autodocs"],
  decorators: [withAdminShell()],
  parameters: { layout: "fullscreen" },
  args: {
    initialPolicy: sampleLoanPolicy,
  },
} satisfies Meta<typeof LoanPolicyPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Defaults: Story = {
  name: "Školské pravidlá",
};
