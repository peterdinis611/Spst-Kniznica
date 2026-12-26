import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleAdminProbe } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { HealthToolsPage } from "./HealthToolsPage";

const meta = {
  title: "Admin/Tools/HealthToolsPage",
  component: HealthToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/admin/probe": sampleAdminProbe }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof HealthToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MixedHealth: Story = {
  name: "Čiastočne zdravé",
};
