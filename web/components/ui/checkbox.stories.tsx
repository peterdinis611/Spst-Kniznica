import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Checkbox } from "./checkbox";
import { Label } from "./label";

const meta = {
  title: "UI/Checkbox",
  component: Checkbox,
  tags: ["autodocs"],
  args: {
    disabled: false,
    defaultChecked: false,
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Label className="gap-2">
      <Checkbox id="available" {...args} />
      Len dostupné knihy
    </Label>
  ),
};

export const Checked: Story = {
  args: { defaultChecked: true },
  render: Default.render,
};

export const Disabled: Story = {
  args: { disabled: true },
  render: Default.render,
};

export const DisabledChecked: Story = {
  args: { disabled: true, defaultChecked: true },
  render: Default.render,
};
