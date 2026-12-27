import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { TicketsToolsPage } from "./TicketsToolsPage";

const sampleTickets = {
  total: 1,
  openCount: 1,
  items: [
    {
      id: "11111111-1111-1111-1111-111111111111",
      code: "T-A1B2C3",
      kind: "bug",
      subject: "Katalóg nenačíta výsledky",
      message: "Po zadaní ISBN ostane stránka prázdna.",
      pagePath: "/books",
      reporterName: "Jana Kováčová",
      reporterEmail: "jana@spst.sk",
      reporterUserId: "user-jana",
      source: "web",
      status: "open",
      staffNote: null,
      notifyStatus: "sent",
      notifyError: null,
      createdAt: "2026-12-26T10:00:00.000Z",
      updatedAt: "2026-12-26T10:00:00.000Z",
      closedAt: null,
    },
  ],
};

const meta = {
  title: "Admin/Tools/TicketsToolsPage",
  component: TicketsToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/admin/tickets": sampleTickets,
      "/api/admin/tickets/11111111-1111-1111-1111-111111111111":
        sampleTickets.items[0],
    }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof TicketsToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithOpenTicket: Story = {
  name: "Otvorený tiket",
};
