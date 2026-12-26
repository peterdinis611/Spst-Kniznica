import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { AnalyticsToolsPage } from "./AnalyticsToolsPage";

const sample = {
  days: 14,
  pageViews: 128,
  uniqueVisitors: 41,
  searches: 19,
  bookViews: 36,
  topPaths: [
    { key: "/books", count: 54 },
    { key: "/", count: 31 },
  ],
  topBooks: [{ key: "c3333333-3333-4333-8333-33333333301b", count: 12 }],
  topQueries: [{ key: "fyzika", count: 7 }],
  topReferrers: [{ key: "spst.sk", count: 9 }],
  daily: [
    { day: "2026-12-25", pageViews: 40, visitors: 18 },
    { day: "2026-12-26", pageViews: 88, visitors: 29 },
  ],
};

const meta = {
  title: "Admin/Tools/AnalyticsToolsPage",
  component: AnalyticsToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/admin/analytics": sample }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AnalyticsToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
