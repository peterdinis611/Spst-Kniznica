import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleAdminAlerts } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { AlertsToolsPage } from "./AlertsToolsPage";

const meta = {
  title: "Admin/Tools/AlertsToolsPage",
  component: AlertsToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/admin/alerts": sampleAdminAlerts }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AlertsToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithAlerts: Story = {
  name: "Kritické a varovanie",
};
