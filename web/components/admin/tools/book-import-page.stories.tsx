import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { BookImportPage } from "./BookImportPage";

const meta = {
  title: "Admin/Tools/BookImportPage",
  component: BookImportPage,
  tags: ["autodocs"],
  decorators: [withAdminShell()],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof BookImportPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Upload: Story = {
  name: "Nahratie súboru",
};
