import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmailTipTap } from "./EmailTipTap";

const meta = {
  title: "Admin/Tools/EmailTipTap",
  component: EmailTipTap,
  tags: ["autodocs"],
  args: {
    initialHtml:
      "<p>Dobrý deň,</p><p>pripomíname termín vrátenia titulu <strong>1984</strong>.</p>",
    onChange: () => undefined,
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "TipTap editor e-mailových šablón: nadpisy, farby, odkazy a tlačidlo s tokenom.",
      },
    },
  },
} satisfies Meta<typeof EmailTipTap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Draft: Story = {
  name: "Koncept listu",
};
