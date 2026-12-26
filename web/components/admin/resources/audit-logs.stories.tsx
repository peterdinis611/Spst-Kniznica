import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminResource } from "@/.storybook/admin-decorators";

function ResourceStory() {
  return null;
}

const meta = {
  title: "Admin/Resources/AuditLogs",
  component: ResourceStory,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Záznamy auditu: zoznam akcií personálu a detail s JSON kontextom.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = {
  name: "Zoznam",
  decorators: [withAdminResource({ resource: "audit-logs", view: "list" })],
};

export const Empty: Story = {
  name: "Prázdny zoznam",
  decorators: [
    withAdminResource({ resource: "audit-logs", view: "list", empty: true }),
  ],
};

export const Show: Story = {
  name: "Detail book.update",
  decorators: [
    withAdminResource({
      resource: "audit-logs",
      view: "show",
      id: "audit-book-update",
    }),
  ],
};
