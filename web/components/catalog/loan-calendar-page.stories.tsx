import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  guestUser,
  readerUser,
  sampleReaderCalendar,
} from "@/.storybook/fixtures";
import { AbilityProvider } from "@/components/auth/AbilityProvider";
import { MockAuthProvider } from "@/components/auth/AuthProvider";
import type { AuthUser } from "@/lib/auth/types";
import { LoanCalendarPage } from "./LoanCalendarPage";

function authDecorator(user: AuthUser | null, ready = true): Decorator {
  return (Story) => (
    <MockAuthProvider value={{ ready, user, entraEnabled: false }}>
      <AbilityProvider>
        <div className="mx-auto max-w-5xl px-4 py-8">
          <Story />
        </div>
      </AbilityProvider>
    </MockAuthProvider>
  );
}

const meta = {
  title: "Catalog/LoanCalendarPage",
  component: LoanCalendarPage,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    nextjs: {
      appDirectory: true,
      navigation: { pathname: "/library/calendar" },
    },
    docs: {
      description: {
        component:
          "Stránka kalendára výpožičiek. Host vidí výzvu na prihlásenie; čitateľ dostane seedovaný `initialCalendar`.",
      },
    },
  },
  args: {
    initialCalendar: sampleReaderCalendar,
  },
} satisfies Meta<typeof LoanCalendarPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Citatel: Story = {
  name: "Čitateľ",
  decorators: [authDecorator(readerUser)],
};

export const Host: Story = {
  name: "Host · prihlásenie",
  decorators: [authDecorator(guestUser)],
};

export const Nacitanie: Story = {
  name: "Načítanie auth",
  decorators: [authDecorator(readerUser, false)],
};
