import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminResource } from "@/.storybook/admin-decorators";

function ResourceStory() {
  return null;
}

const meta = {
  title: "Admin/Resources/Books",
  component: ResourceStory,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Katalóg kníh v react-admin: zoznam, detail s exemplármi a výpožičkami, úprava a nový záznam. Dáta sú fixture provider, bez live BookService.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = {
  name: "Zoznam",
  decorators: [withAdminResource({ resource: "books", view: "list" })],
};

export const Empty: Story = {
  name: "Prázdny fond",
  decorators: [
    withAdminResource({ resource: "books", view: "list", empty: true }),
  ],
};

export const Show: Story = {
  name: "Detail 1984",
  decorators: [
    withAdminResource({ resource: "books", view: "show", id: "book-1984" }),
  ],
};

export const Edit: Story = {
  name: "Úprava 1984",
  decorators: [
    withAdminResource({ resource: "books", view: "edit", id: "book-1984" }),
  ],
};

export const Create: Story = {
  name: "Nová kniha",
  decorators: [withAdminResource({ resource: "books", view: "create" })],
};
