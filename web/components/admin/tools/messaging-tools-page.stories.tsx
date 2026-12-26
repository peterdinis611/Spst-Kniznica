import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleMessagingStatus, sampleQueueBoard } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { MessagingToolsPage } from "./MessagingToolsPage";

const meta = {
  title: "Admin/Tools/MessagingToolsPage",
  component: MessagingToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/messaging/status": sampleMessagingStatus,
      "/api/messaging/queues": sampleQueueBoard,
    }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof MessagingToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Queues: Story = {
  name: "Kafka a RabbitMQ",
};
