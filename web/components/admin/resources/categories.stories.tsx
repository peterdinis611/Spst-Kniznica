import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminResource } from "@/.storybook/admin-decorators";

function ResourceStory() {
  return null;
}

const meta = {
  title: "Admin/Resources/Categories",
  component: ResourceStory,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Kategórie v react-admin: zoznam s farbou, detail s titulmi, úprava a nový záznam.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = {
  name: "Zoznam",
  decorators: [withAdminResource({ resource: "categories", view: "list" })],
};

export const Empty: Story = {
  name: "Prázdny zoznam",
  decorators: [
    withAdminResource({ resource: "categories", view: "list", empty: true }),
  ],
};

export const Show: Story = {
  name: "Detail Sci-fi",
  decorators: [
    withAdminResource({
      resource: "categories",
      view: "show",
      id: "cat-scifi",
    }),
  ],
};

export const Edit: Story = {
  name: "Úprava Sci-fi",
  decorators: [
    withAdminResource({
      resource: "categories",
      view: "edit",
      id: "cat-scifi",
    }),
  ],
};

export const Create: Story = {
  name: "Nová kategória",
  decorators: [withAdminResource({ resource: "categories", view: "create" })],
};
