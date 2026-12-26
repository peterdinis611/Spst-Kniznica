import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleOrderQueue } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { OrdersToolsPage } from "./OrdersToolsPage";

const meta = {
  title: "Admin/Tools/OrdersToolsPage",
  component: OrdersToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/orders/queue": sampleOrderQueue }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof OrdersToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Queue: Story = {
  name: "Fronta s čakajúcimi úlohami",
};
