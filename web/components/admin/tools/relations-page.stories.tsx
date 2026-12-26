import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleRelationSummary } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { RelationsPage } from "./RelationsPage";

const meta = {
  title: "Admin/Tools/RelationsPage",
  component: RelationsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/relations/summary": sampleRelationSummary }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof RelationsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Summary: Story = {
  name: "Súhrn väzieb",
};
