import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { EmailTokenChips } from "./email/EmailTokenChips";

const meta = {
  title: "Admin/Tools/EmailTokenChips",
  component: EmailTokenChips,
  tags: ["autodocs"],
  args: {
    insertTarget: "body",
    usedTokens: ["BookTitle", "DueDate"],
    onInsert: fn(),
  },
  parameters: {
    layout: "padded",
  },
} satisfies Meta<typeof EmailTokenChips>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DoListu: Story = {
  name: "Do listu",
};

export const DoPredmetu: Story = {
  name: "Do predmetu",
  args: {
    insertTarget: "subject",
    usedTokens: ["BookTitle"],
  },
};
