import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleDeskDailyDto } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { DeskToolsPage } from "./DeskToolsPage";

const meta = {
  title: "Admin/Tools/DeskToolsPage",
  component: DeskToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/bookings/desk/daily": sampleDeskDailyDto }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DeskToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Today: Story = {
  name: "Dnešný pult",
};
