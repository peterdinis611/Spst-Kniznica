import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { EmailTemplateToolbar } from "./email/EmailTemplateToolbar";

const meta = {
  title: "Admin/Tools/EmailTemplateToolbar",
  component: EmailTemplateToolbar,
  tags: ["autodocs"],
  args: {
    busy: false,
    canDelete: true,
    onSave: fn(),
    onDelete: fn(),
  },
  parameters: {
    layout: "padded",
  },
} satisfies Meta<typeof EmailTemplateToolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const UlozitAZmazat: Story = {
  name: "Uložiť a zmazať",
};

export const NovaBezMazania: Story = {
  name: "Nová · bez mazania",
  args: {
    canDelete: false,
  },
};

export const Ukladam: Story = {
  args: {
    busy: true,
  },
};
