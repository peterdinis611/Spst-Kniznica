import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { DataExportPage } from "./DataExportPage";

const meta = {
  title: "Admin/Tools/DataExportPage",
  component: DataExportPage,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DataExportPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Administrator: Story = {
  name: "Administrátor",
  decorators: [withAdminShell(["admin"])],
};

export const Librarian: Story = {
  name: "Knihovník",
  decorators: [withAdminShell(["Librarian"])],
};
