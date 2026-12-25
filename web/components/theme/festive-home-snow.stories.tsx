import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { FestiveHomeSnow } from "./festive-home-snow";

const meta = {
  title: "Theme/FestiveHomeSnow",
  component: FestiveHomeSnow,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Sneh a girlanda na domovskej stránke. Aktívne od 1. decembra do 6. januára; mimo sezóny komponent nič nevykreslí.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div className="relative min-h-[28rem] overflow-hidden border border-rule bg-paper dark:border-white/10">
        <p className="relative z-10 px-8 pt-16 font-display text-4xl tracking-tight text-ink">
          SPST Knižnica
        </p>
        <p className="relative z-10 mt-3 max-w-md px-8 text-sm text-muted-foreground">
          Vianočná vrstva na landing page — sneh, svetlá a mäkký glow.
        </p>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FestiveHomeSnow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Domov: Story = {
  name: "Domov · sezóna",
};
