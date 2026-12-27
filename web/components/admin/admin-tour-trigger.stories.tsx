import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { AdminTourTrigger } from "./AdminTourTrigger";

const meta = {
  title: "Admin/AdminTourTrigger",
  component: AdminTourTrigger,
  tags: ["autodocs"],
  decorators: [withAdminShell()],
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "Tlačidlo v admin lište, ktoré spúšťa driver.js prehliadku administrácie.",
      },
    },
  },
} satisfies Meta<typeof AdminTourTrigger>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: "Predvolené",
};
