import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleFines } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { FinesToolsPage } from "./FinesToolsPage";

const meta = {
  title: "Admin/Tools/FinesToolsPage",
  component: FinesToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/bookings/fines": sampleFines }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof FinesToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OpenAndPaid: Story = {
  name: "Otvorená a uhradená",
};

export const Empty: Story = {
  name: "Bez pokút",
  decorators: [withMockApi({ "/api/bookings/fines": [] })],
};
