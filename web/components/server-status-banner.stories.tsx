import type { ReactNode } from "react";
import { useEffect } from "react";
import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite";
import { ServerStatusBanner } from "./server-status-banner";

function HealthFetchMock({
  ok,
  children,
}: {
  ok: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    const original = window.fetch;
    window.fetch = async (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (url.includes("/api/ops/stack-status")) {
        if (!ok) {
          return Promise.reject(new TypeError("Failed to fetch"));
        }
        return new Response(
          JSON.stringify({
            level: "offline",
            label: "Odpojené",
            userMessage: "Storybook mock: server nedostupný.",
            checkedAt: new Date().toISOString(),
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return original(input, init);
    };
    return () => {
      window.fetch = original;
    };
  }, [ok]);

  return (
    <div className="-m-8">
      {children}
      <div className="p-8 text-sm text-muted-foreground">
        {ok
          ? "Pri online stave je banner skrytý (null)."
          : "Banner sa zobrazí po offline stave z /api/ops/stack-status."}
      </div>
    </div>
  );
}

function mockHealth(ok: boolean): Decorator {
  return (Story) => (
    <HealthFetchMock ok={ok}>
      <Story />
    </HealthFetchMock>
  );
}

const meta = {
  title: "System/ServerStatusBanner",
  component: ServerStatusBanner,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Globálny banner pri výpadku alebo degradácii stacku. Polling ~8 s cez `/api/ops/stack-status`.",
      },
    },
  },
} satisfies Meta<typeof ServerStatusBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Offline: Story = {
  name: "Odpojené",
  decorators: [mockHealth(false)],
};

export const OnlineHidden: Story = {
  name: "Online · skryté",
  decorators: [mockHealth(true)],
};
