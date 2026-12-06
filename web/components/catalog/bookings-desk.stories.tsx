import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  readerUser,
  sampleBooks,
  sampleDeskBookings,
  staffUser,
  teacherUser,
} from "@/.storybook/fixtures";
import { AbilityProvider } from "@/components/auth/AbilityProvider";
import { MockAuthProvider } from "@/components/auth/AuthProvider";
import type { AuthUser } from "@/lib/auth/types";
import { BookingsDesk } from "./BookingsDesk";

function authDecorator(user: AuthUser | null, ready = true): Decorator {
  return (Story) => (
    <MockAuthProvider value={{ ready, user, entraEnabled: true }}>
      <AbilityProvider>
        <Story />
      </AbilityProvider>
    </MockAuthProvider>
  );
}

const catalog = sampleBooks.map((book) => ({
  id: book.id,
  title: book.title,
  author: book.author,
}));

const meta = {
  title: "Catalog/BookingsDesk",
  component: BookingsDesk,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    nextjs: {
      appDirectory: true,
      navigation: { pathname: "/bookings" },
    },
    docs: {
      description: {
        component:
          "Výpožičný pult: čitateľ (moje lístky), personál (celý pult + filter triedy), učiteľ (badge Trieda / ClassLoans).",
      },
    },
  },
  args: {
    initialBookings: sampleDeskBookings,
    initialTotal: sampleDeskBookings.length,
    catalog,
  },
} satisfies Meta<typeof BookingsDesk>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reader: Story = {
  name: "Čitateľ · moje lístky",
  decorators: [authDecorator(readerUser)],
};

export const Staff: Story = {
  name: "Personál · pult",
  decorators: [authDecorator(staffUser)],
};

export const Teacher: Story = {
  name: "Učiteľ · trieda",
  decorators: [authDecorator(teacherUser)],
};
