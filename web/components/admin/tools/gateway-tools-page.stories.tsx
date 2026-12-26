import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleGatewayStatus } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { GatewayToolsPage } from "./GatewayToolsPage";

const meta = {
  title: "Admin/Tools/GatewayToolsPage",
  component: GatewayToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/gateway/status": sampleGatewayStatus }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof GatewayToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Routes: Story = {
  name: "Trasy a clustre",
};
