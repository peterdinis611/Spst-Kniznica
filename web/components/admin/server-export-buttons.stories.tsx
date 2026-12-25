import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { ServerExportButtons } from "./ServerExportButtons";

const meta = {
  title: "Admin/ServerExportButtons",
  component: ServerExportButtons,
  tags: ["autodocs"],
  decorators: [withAdminShell()],
  args: {
    path: "/api/admin/export/books",
    fileStem: "knihy",
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "CSV / XML / XLSX / PDF export. Stiahnutie v Storybooku zlyhá bez admin API.",
      },
    },
  },
} satisfies Meta<typeof ServerExportButtons>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      <ServerExportButtons {...args} />
    </div>
  ),
};
