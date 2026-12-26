import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminResource } from "@/.storybook/admin-decorators";

function ResourceStory() {
  return null;
}

const meta = {
  title: "Admin/Resources/Authors",
  component: ResourceStory,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Autori v react-admin: zoznam, detail s titulmi, úprava a nový záznam. Dáta sú fixture provider.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const List: Story = {
  name: "Zoznam",
  decorators: [withAdminResource({ resource: "authors", view: "list" })],
};

export const Empty: Story = {
  name: "Prázdny zoznam",
  decorators: [
    withAdminResource({ resource: "authors", view: "list", empty: true }),
  ],
};

export const Show: Story = {
  name: "Detail Orwell",
  decorators: [
    withAdminResource({
      resource: "authors",
      view: "show",
      id: "author-orwell",
    }),
  ],
};

export const Edit: Story = {
  name: "Úprava Orwell",
  decorators: [
    withAdminResource({
      resource: "authors",
      view: "edit",
      id: "author-orwell",
    }),
  ],
};

export const Create: Story = {
  name: "Nový autor",
  decorators: [withAdminResource({ resource: "authors", view: "create" })],
};
