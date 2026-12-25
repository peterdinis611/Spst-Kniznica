import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { EmailTemplatePicker } from "./email/EmailTemplatePicker";

const items = [
  { id: "loan-borrowed", name: "Požičanie" },
  { id: "loan-returned", name: "Vrátenie" },
  { id: "due-reminder", name: "Pripomienka" },
  { id: "waitlist-ready", name: "Waitlist" },
];

const meta = {
  title: "Admin/Tools/EmailTemplatePicker",
  component: EmailTemplatePicker,
  tags: ["autodocs"],
  args: {
    items,
    activeId: "loan-borrowed",
    onNew: fn(),
    onOpen: fn(),
  },
  parameters: {
    layout: "padded",
  },
} satisfies Meta<typeof EmailTemplatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const VybrataSablona: Story = {
  name: "Vybratá šablóna",
};

export const Nova: Story = {
  name: "Nová šablóna",
  args: {
    activeId: null,
  },
};
