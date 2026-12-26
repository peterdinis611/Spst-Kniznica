import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleDeskBookings, staffUser } from "@/.storybook/fixtures";
import { AbilityProvider } from "@/components/auth/AbilityProvider";
import { MockAuthProvider } from "@/components/auth/AuthProvider";
import { BookOpenTickets } from "./BookOpenTickets";

const withStaff: Decorator = (Story) => (
  <MockAuthProvider value={{ ready: true, user: staffUser }}>
    <AbilityProvider>
      <Story />
    </AbilityProvider>
  </MockAuthProvider>
);

const meta = {
  title: "Catalog/BookOpenTickets",
  component: BookOpenTickets,
  tags: ["autodocs"],
  decorators: [withStaff],
  args: {
    bookId: "book-1984",
    initialItems: sampleDeskBookings.filter((item) => item.bookId === "book-1984"),
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof BookOpenTickets>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OpenReservation: Story = {
  name: "Otvorená rezervácia",
};
