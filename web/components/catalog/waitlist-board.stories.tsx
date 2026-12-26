import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleWaitlist } from "@/.storybook/fixtures";
import { WaitlistBoard } from "./WaitlistBoard";

const titles = new Map([
  ["book-1984", { id: "book-1984", title: "1984", author: "George Orwell" }],
]);

const meta = {
  title: "Catalog/WaitlistBoard",
  component: WaitlistBoard,
  tags: ["autodocs"],
  args: {
    titles,
    entraEnabled: false,
    getAccessToken: async () => null,
    initialEntries: sampleWaitlist,
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof WaitlistBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TwoReaders: Story = {
  name: "Dvaja čakatelia",
};

export const Empty: Story = {
  name: "Prázdna fronta",
  args: { initialEntries: [] },
};
