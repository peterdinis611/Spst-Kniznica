import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleServiceRegistry } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { ServicesRegistryPage } from "./ServicesRegistryPage";

const meta = {
  title: "Admin/Tools/ServicesRegistryPage",
  component: ServicesRegistryPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/admin/services": sampleServiceRegistry }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof ServicesRegistryPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Registry: Story = {
  name: "Register služieb",
};
