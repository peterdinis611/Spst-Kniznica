import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { LinksToolsPage } from "./LinksToolsPage";

const meta = {
  title: "Admin/Tools/LinksToolsPage",
  component: LinksToolsPage,
  tags: ["autodocs"],
  decorators: [withAdminShell()],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof LinksToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Directory: Story = {
  name: "Web, nástroje a Swagger",
};
