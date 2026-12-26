import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleWaitlist } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { WaitlistToolsPage } from "./WaitlistToolsPage";

const meta = {
  title: "Admin/Tools/WaitlistToolsPage",
  component: WaitlistToolsPage,
  tags: ["autodocs"],
  decorators: [withAdminShell()],
  parameters: { layout: "fullscreen" },
  args: {
    initialEntries: sampleWaitlist,
  },
} satisfies Meta<typeof WaitlistToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Queue: Story = {
  name: "Dvaja čakatelia",
};

export const Empty: Story = {
  name: "Prázdna fronta",
  args: { initialEntries: [] },
};
