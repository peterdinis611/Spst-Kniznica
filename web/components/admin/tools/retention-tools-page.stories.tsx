import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleLogStats } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { RetentionToolsPage } from "./RetentionToolsPage";

const meta = {
  title: "Admin/Tools/RetentionToolsPage",
  component: RetentionToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/logs/stats": sampleLogStats }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof RetentionToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Stats: Story = {
  name: "Štatistiky logov",
};
