import { useLayoutEffect } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { queueToastFlash } from "@/lib/toast-flash";
import { SileoToaster } from "./SileoToaster";
import { ToastFlashListener } from "./ToastFlashListener";

function FlashDemo() {
  useLayoutEffect(() => {
    queueToastFlash({
      kind: "success",
      title: "Odhlásenie prebehlo",
      description: "Flash toast prežil celostránkový redirect.",
    });
  }, []);

  return (
    <div className="space-y-3">
      <ToastFlashListener />
      <SileoToaster />
      <p className="text-sm text-muted-foreground">
        Po načítaní sa prehrá toast uložený pred redirectom.
      </p>
    </div>
  );
}

const meta = {
  title: "Toast/ToastFlashListener",
  component: ToastFlashListener,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Prehrá toast uložený do sessionStorage pred full-page redirectom (napr. MSAL logout).",
      },
    },
  },
} satisfies Meta<typeof ToastFlashListener>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AfterRedirect: Story = {
  name: "Po redirecte",
  render: () => <FlashDemo />,
};
