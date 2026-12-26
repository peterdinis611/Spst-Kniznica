import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { SupportTicketForm } from "./SupportTicketForm";

const meta = {
  title: "Catalog/SupportTicketForm",
  component: SupportTicketForm,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <AuthProvider>
        <div className="bg-paper p-6 text-ink">
          <Story />
        </div>
      </AuthProvider>
    ),
  ],
} satisfies Meta<typeof SupportTicketForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
