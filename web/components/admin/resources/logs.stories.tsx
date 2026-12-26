import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminResource } from "@/.storybook/admin-decorators";

function ResourceStory() {
  return null;
}

const meta = {
  title: "Admin/Resources/Logs",
  component: ResourceStory,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Aplikačné logy: zoznam podľa úrovne a služby plus detail so exception a properties.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = {
  name: "Zoznam",
  decorators: [withAdminResource({ resource: "logs", view: "list" })],
};

export const Empty: Story = {
  name: "Prázdny zoznam",
  decorators: [
    withAdminResource({ resource: "logs", view: "list", empty: true }),
  ],
};

export const Show: Story = {
  name: "Detail chyby",
  decorators: [
    withAdminResource({ resource: "logs", view: "show", id: "log-error" }),
  ],
};
