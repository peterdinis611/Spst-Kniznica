import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleRoleAssignments } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { RolesToolsPage } from "./RolesToolsPage";

const meta = {
  title: "Admin/Tools/RolesToolsPage",
  component: RolesToolsPage,
  tags: ["autodocs"],
  decorators: [withAdminShell()],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Lokálne role (Reader / Librarian / Admin / Teacher) + pole Trieda. Seedované priradenia bez live RoleService.",
      },
    },
  },
} satisfies Meta<typeof RolesToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithAssignments: Story = {
  name: "Zoznam + Teacher",
  args: {
    initialAssignments: sampleRoleAssignments,
  },
};

export const Empty: Story = {
  name: "Prázdny zoznam",
  args: {
    initialAssignments: [],
  },
};
