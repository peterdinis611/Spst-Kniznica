import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "@/components/ui/button";
import { AdminErrorBanner } from "./AdminErrorBanner";

const meta = {
  title: "Admin/AdminErrorBanner",
  component: AdminErrorBanner,
  tags: ["autodocs"],
  args: {
    message: "RoleService neodpovedá. Skontroluj health a skús znova.",
  },
  parameters: {
    layout: "padded",
  },
} satisfies Meta<typeof AdminErrorBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SOpakovat: Story = {
  name: "S opakovaním",
  args: {
    action: (
      <Button className="rounded-none" size="sm" variant="outline">
        Skúsiť znova
      </Button>
    ),
  },
};
