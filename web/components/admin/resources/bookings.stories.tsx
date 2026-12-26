import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminResource } from "@/.storybook/admin-decorators";

function ResourceStory() {
  return null;
}

const meta = {
  title: "Admin/Resources/Bookings",
  component: ResourceStory,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Rezervácie v react-admin: zoznam so stavmi a rýchlymi akciami, detail, úprava a nová výpožička.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = {
  name: "Zoznam",
  decorators: [withAdminResource({ resource: "bookings", view: "list" })],
};

export const Empty: Story = {
  name: "Prázdny zoznam",
  decorators: [
    withAdminResource({ resource: "bookings", view: "list", empty: true }),
  ],
};

export const Show: Story = {
  name: "Detail rezervácie",
  decorators: [
    withAdminResource({
      resource: "bookings",
      view: "show",
      id: "booking-reserved",
    }),
  ],
};

export const Overdue: Story = {
  name: "Detail po termíne",
  decorators: [
    withAdminResource({
      resource: "bookings",
      view: "show",
      id: "booking-overdue",
    }),
  ],
};

export const Edit: Story = {
  name: "Úprava rezervácie",
  decorators: [
    withAdminResource({
      resource: "bookings",
      view: "edit",
      id: "booking-reserved",
    }),
  ],
};

export const Create: Story = {
  name: "Nová rezervácia",
  decorators: [withAdminResource({ resource: "bookings", view: "create" })],
};
