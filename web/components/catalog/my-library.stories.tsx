import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  readerUser,
  sampleBooks,
  sampleDeskBookings,
  sampleFavorites,
} from "@/.storybook/fixtures";
import { AbilityProvider } from "@/components/auth/AbilityProvider";
import { MockAuthProvider } from "@/components/auth/AuthProvider";
import type { AuthUser } from "@/lib/auth/types";
import { MyLibrary } from "./MyLibrary";

function authDecorator(user: AuthUser | null, ready = true): Decorator {
  return (Story) => (
    <MockAuthProvider value={{ ready, user, entraEnabled: true }}>
      <AbilityProvider>
        <div className="mx-auto max-w-5xl px-4 py-8">
          <Story />
        </div>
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
  title: "Catalog/MyLibrary",
  component: MyLibrary,
  tags: ["autodocs"],
  decorators: [authDecorator(readerUser)],
  parameters: {
    layout: "fullscreen",
    nextjs: {
      appDirectory: true,
      navigation: { pathname: "/library" },
    },
    docs: {
      description: {
        component:
          "Moja knižnica: výpožičky, waitlist a obľúbené s listName chips (Obľúbené / predmet).",
      },
    },
  },
  args: {
    initialBookings: sampleDeskBookings.filter(
      (b) => b.borrowerEmail === readerUser.email,
    ),
    catalog,
  },
} satisfies Meta<typeof MyLibrary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithLists: Story = {
  name: "Zoznamy predmetov",
  args: {
    initialFavorites: sampleFavorites,
  },
};

export const EmptyFavorites: Story = {
  name: "Prázdne obľúbené",
  args: {
    initialBookings: [],
    initialFavorites: [],
  },
};
