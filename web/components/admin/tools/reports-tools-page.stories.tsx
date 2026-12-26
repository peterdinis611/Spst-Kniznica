import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  sampleBookingMonthlyReport,
  sampleBookingReportSummary,
  sampleCatalogOpsReport,
  sampleInventorySummary,
} from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { ReportsToolsPage } from "./ReportsToolsPage";

const meta = {
  title: "Admin/Tools/ReportsToolsPage",
  component: ReportsToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/bookings/reports/summary": sampleBookingReportSummary,
      "/api/bookings/reports/monthly": sampleBookingMonthlyReport,
      "/api/books/inventory/reports/summary": sampleInventorySummary,
      "/api/books/reports": sampleCatalogOpsReport,
    }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof ReportsToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MonthOverview: Story = {
  name: "Súhrn a mesiace",
};
