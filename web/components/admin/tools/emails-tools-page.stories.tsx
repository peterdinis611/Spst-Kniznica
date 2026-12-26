import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleEmailMessages, sampleEmailStatus } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { EmailsToolsPage } from "./EmailsToolsPage";

const meta = {
  title: "Admin/Tools/EmailsToolsPage",
  component: EmailsToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/emails/status": sampleEmailStatus,
      "/api/emails": sampleEmailMessages,
      "/api/emails/mail-1": {
        ...sampleEmailMessages[0],
        bodyText: "Rezervácia 1984 je pripravená na vyzdvihnutie.",
      },
      "/api/emails/templates/custom": [
        {
          id: "tpl-1",
          key: "custom-welcome",
          name: "Uvítanie",
          subject: "Vitaj v knižnici",
          bodyText: "Dobrý deň, {{BorrowerName}}.",
          bodyHtml: "<p>Dobrý deň, {{BorrowerName}}.</p>",
          updatedAt: new Date().toISOString(),
        },
      ],
    }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof EmailsToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Recent: Story = {
  name: "Odoslané a zlyhané",
};
