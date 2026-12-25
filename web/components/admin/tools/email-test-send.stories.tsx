import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { EmailTestSend } from "./email/EmailTestSend";

function EmailTestSendDemo({
  busy,
  initialTo,
  onSend,
}: {
  busy: boolean;
  initialTo: string;
  onSend: () => void;
}) {
  const [testTo, setTestTo] = useState(initialTo);
  return (
    <div className="max-w-sm">
      <EmailTestSend
        busy={busy}
        testTo={testTo}
        onChange={setTestTo}
        onSend={onSend}
      />
    </div>
  );
}

const meta = {
  title: "Admin/Tools/EmailTestSend",
  component: EmailTestSend,
  tags: ["autodocs"],
  args: {
    busy: false,
    testTo: "petra@spst.sk",
    onChange: fn(),
    onSend: fn(),
  },
  parameters: {
    layout: "padded",
  },
} satisfies Meta<typeof EmailTestSend>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pripravene: Story = {
  name: "Pripravené",
  render: (args) => (
    <EmailTestSendDemo
      busy={args.busy}
      initialTo={args.testTo}
      onSend={args.onSend}
    />
  ),
};

export const PrazdnaAdresa: Story = {
  name: "Prázdna adresa",
  args: {
    testTo: "",
  },
  render: (args) => (
    <EmailTestSendDemo
      busy={args.busy}
      initialTo={args.testTo}
      onSend={args.onSend}
    />
  ),
};
