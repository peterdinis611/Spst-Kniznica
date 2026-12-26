import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite";
import { guestUser, sampleDeskDaily, sampleWaitlist, staffUser } from "@/.storybook/fixtures";
import { AbilityProvider } from "@/components/auth/AbilityProvider";
import { MockAuthProvider } from "@/components/auth/AuthProvider";
import type { AuthUser } from "@/lib/auth/types";
import { DeskDailyBoard } from "./DeskDailyBoard";

function authDecorator(user: AuthUser | null): Decorator {
  return (Story) => (
    <MockAuthProvider value={{ ready: true, user }}>
      <AbilityProvider>
        <div className="mx-auto max-w-5xl px-4 py-8">
          <Story />
        </div>
      </AbilityProvider>
    </MockAuthProvider>
  );
}

const meta = {
  title: "Catalog/DeskDailyBoard",
  component: DeskDailyBoard,
  tags: ["autodocs"],
  decorators: [authDecorator(staffUser)],
  parameters: {
    layout: "fullscreen",
    nextjs: { appDirectory: true, navigation: { pathname: "/desk" } },
  },
  args: {
    initialBoard: sampleDeskDaily,
    initialWaitlist: sampleWaitlist,
  },
} satisfies Meta<typeof DeskDailyBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const StaffToday: Story = {
  name: "Personál · dnešok",
};

export const Guest: Story = {
  name: "Host",
  decorators: [authDecorator(guestUser)],
};
