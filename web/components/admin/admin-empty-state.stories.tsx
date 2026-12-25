import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "@/components/ui/button";
import { AdminEmptyState } from "./AdminEmptyState";

const meta = {
  title: "Admin/AdminEmptyState",
  component: AdminEmptyState,
  tags: ["autodocs"],
  args: {
    title: "Žiadne záznamy",
    description: "Po filtrovaní nezostal žiadny riadok. Skús širší dopyt.",
  },
  parameters: {
    layout: "padded",
  },
} satisfies Meta<typeof AdminEmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SAkciou: Story = {
  name: "S akciou",
  args: {
    action: (
      <Button className="rounded-none" variant="outline">
        Vyčistiť filtre
      </Button>
    ),
  },
};
