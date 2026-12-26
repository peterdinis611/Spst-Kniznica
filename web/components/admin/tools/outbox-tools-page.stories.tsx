import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleOutboxBoard } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { OutboxToolsPage } from "./OutboxToolsPage";

const meta = {
  title: "Admin/Tools/OutboxToolsPage",
  component: OutboxToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/bookings/outbox": sampleOutboxBoard }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof OutboxToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PendingAndDead: Story = {
  name: "Čakajúce a dead-letter",
};
