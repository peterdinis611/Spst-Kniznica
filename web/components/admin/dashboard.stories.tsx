import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  sampleAdminOverview,
  sampleAdminOverviewPartial,
} from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { AdminDashboardPanels } from "./Dashboard";

const meta = {
  title: "Admin/Dashboard",
  component: AdminDashboardPanels,
  tags: ["autodocs"],
  decorators: [withAdminShell()],
  parameters: {
    layout: "fullscreen",
    nextjs: { appDirectory: true },
    docs: {
      description: {
        component:
          "Prevádzkový pult: live counts, pozornosť, zdravie služieb a sekcia Školský rok (top tituly, overdue rate, kategórie).",
      },
    },
  },
  args: {
    isAdmin: true,
    actorName: "Admin SPST",
    dataUpdatedAt: Date.now(),
    isFetching: false,
    error: null,
  },
} satisfies Meta<typeof AdminDashboardPanels>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SchoolYear: Story = {
  name: "Školský rok",
  args: {
    data: sampleAdminOverview,
  },
};

export const Partial: Story = {
  name: "Čiastočné dáta",
  args: {
    data: sampleAdminOverviewPartial,
  },
};

export const Loading: Story = {
  name: "Načítanie",
  args: {
    data: null,
    isFetching: true,
  },
};
