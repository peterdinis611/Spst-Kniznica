import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite";
import { readerUser, sampleBookingHistory } from "@/.storybook/fixtures";
import { AbilityProvider } from "@/components/auth/AbilityProvider";
import { MockAuthProvider } from "@/components/auth/AuthProvider";
import { BookingHistoryPanel } from "./BookingHistoryPanel";

const withReader: Decorator = (Story) => (
  <MockAuthProvider value={{ ready: true, user: readerUser }}>
    <AbilityProvider>
      <div className="mx-auto max-w-3xl px-4 py-8">
        <Story />
      </div>
    </AbilityProvider>
  </MockAuthProvider>
);

const meta = {
  title: "Catalog/BookingHistoryPanel",
  component: BookingHistoryPanel,
  tags: ["autodocs"],
  decorators: [withReader],
  parameters: { layout: "fullscreen" },
  args: {
    canReadClassLoans: false,
    canManageDesk: false,
    initialHistory: sampleBookingHistory,
  },
} satisfies Meta<typeof BookingHistoryPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mine: Story = {
  name: "Moje výpožičky",
};

export const Empty: Story = {
  name: "Bez histórie",
  args: {
    initialHistory: {
      borrowerEmail: "petra@spst.sk",
      className: null,
      total: 0,
      open: 0,
      overdue: 0,
      items: [],
    },
  },
};
