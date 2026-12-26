import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { LifecycleToolsPage } from "./LifecycleToolsPage";

const result = {
  markedOverdue: 2,
  remindersQueued: 4,
  digestsQueued: 1,
  expiredReservations: 1,
  overdueIds: ["booking-overdue"],
  reminderBookingIds: ["booking-active"],
  expiredReservationIds: ["booking-reserved"],
};

const meta = {
  title: "Admin/Tools/LifecycleToolsPage",
  component: LifecycleToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/bookings/lifecycle/mark-overdue": result,
      "/api/bookings/lifecycle/expire-reservations": result,
      "/api/bookings/lifecycle/due-reminders": result,
      "/api/bookings/lifecycle/staff-overdue-digest": result,
    }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof LifecycleToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Actions: Story = {
  name: "Dávkové akcie",
};
