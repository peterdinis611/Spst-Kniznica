import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleCacheStats, sampleCacheStatus } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { CacheToolsPage } from "./CacheToolsPage";

const meta = {
  title: "Admin/Tools/CacheToolsPage",
  component: CacheToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/cache/status": sampleCacheStatus,
      "/api/cache/stats": sampleCacheStats,
      "/api/cache/keys": {
        keys: ["books:1984", "authors:orwell"],
        truncated: false,
        take: 250,
      },
    }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof CacheToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Redis: Story = {
  name: "Redis v poriadku",
};
