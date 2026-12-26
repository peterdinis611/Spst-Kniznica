import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { staffUser, sampleWhoAmI } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { AccountPage } from "./AccountPage";

const meta = {
  title: "Admin/Tools/AccountPage",
  component: AccountPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/admin/whoami": sampleWhoAmI,
      "/api/auth/me": staffUser,
    }),
    withAdminShell(["Librarian"]),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AccountPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Librarian: Story = {
  name: "Knihovník",
};
