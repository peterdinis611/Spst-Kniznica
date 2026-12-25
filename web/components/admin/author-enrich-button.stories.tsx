import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminForm } from "@/.storybook/admin-decorators";
import { AuthorEnrichButton } from "./AuthorEnrichButton";

const meta = {
  title: "Admin/AuthorEnrichButton",
  component: AuthorEnrichButton,
  tags: ["autodocs"],
  decorators: [withAdminForm({ name: "George Orwell" })],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Doplní autora z Wikidata / VIAF. Bez mena vo formulári ukáže warning. HTTP v Storybooku zlyhá.",
      },
    },
  },
} satisfies Meta<typeof AuthorEnrichButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
