import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleBook } from "@/.storybook/fixtures";
import { withAdminForm } from "@/.storybook/admin-decorators";
import { IsbnLookupButton } from "./IsbnLookupButton";

const meta = {
  title: "Admin/IsbnLookupButton",
  component: IsbnLookupButton,
  tags: ["autodocs"],
  decorators: [
    withAdminForm({
      isbn: sampleBook.isbn,
      title: "",
      subtitle: "",
      publisher: "",
    }),
  ],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Načíta bibliografiu podľa ISBN a overí existenciu vo fonde. Vyžaduje `FormProvider` + react-admin notify. Lookup v Storybooku zlyhá bez API.",
      },
    },
  },
} satisfies Meta<typeof IsbnLookupButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
