import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleAuthSettings } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { AuthSettingsPage } from "./AuthSettingsPage";

const meta = {
  title: "Admin/Tools/AuthSettingsPage",
  component: AuthSettingsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/auth/settings": sampleAuthSettings }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AuthSettingsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Entra: Story = {
  name: "Entra a oznámenie",
};
