import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  sampleInventoryReport,
  sampleInventorySession,
} from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { InventoryToolsPage } from "./InventoryToolsPage";

const meta = {
  title: "Admin/Tools/InventoryToolsPage",
  component: InventoryToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/books/inventory/sessions/open": sampleInventorySession,
      "/api/books/inventory/sessions/inv-1/report": sampleInventoryReport,
    }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof InventoryToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OpenSession: Story = {
  name: "Bežiaca relácia",
};

export const NoSession: Story = {
  name: "Bez relácie",
  decorators: [
    withMockApi({
      "/api/books/inventory/sessions/open": () =>
        new Response(JSON.stringify({ title: "Žiadna otvorená inventúra" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
    }),
  ],
};
