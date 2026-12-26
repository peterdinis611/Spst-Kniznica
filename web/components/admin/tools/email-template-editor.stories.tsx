import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { EmailTemplateEditor } from "./EmailTemplateEditor";

const meta = {
  title: "Admin/Tools/EmailTemplateEditor",
  component: EmailTemplateEditor,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/emails/templates/custom": [] }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof EmailTemplateEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Draft: Story = {
  name: "Koncept",
};
