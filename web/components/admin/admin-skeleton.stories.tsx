import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  AdminSkeleton,
  AdminSkeletonList,
  AdminSkeletonMetricTiles,
  AdminSkeletonPanel,
} from "./AdminSkeleton";

const meta = {
  title: "Admin/AdminSkeleton",
  component: AdminSkeleton,
  tags: ["autodocs"],
  args: {
    rows: 4,
    variant: "panel",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["shell", "dashboard", "panel", "list", "cards"],
    },
  },
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof AdminSkeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Shell: Story = {
  args: { variant: "shell" },
};

export const Dashboard: Story = {
  name: "Dashboard",
  args: { variant: "dashboard" },
  parameters: { layout: "padded" },
};

export const Panel: Story = {
  args: { variant: "panel", rows: 4 },
  parameters: { layout: "padded" },
};

export const List: Story = {
  args: { variant: "list", rows: 5 },
  parameters: { layout: "padded" },
};

export const Cards: Story = {
  args: { variant: "cards", rows: 5 },
  parameters: { layout: "padded" },
};

/** Pieces usable outside AdminSkeleton (ToolCard, custom layouts). */
export const ReusablePieces: Story = {
  name: "Reusable pieces",
  parameters: { layout: "padded" },
  render: () => (
    <div className="space-y-8 p-4">
      <AdminSkeletonPanel rows={3} />
      <AdminSkeletonMetricTiles count={4} />
      <AdminSkeletonList rows={3} />
    </div>
  ),
};
