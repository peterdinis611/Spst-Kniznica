import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { FestiveAppearanceProvider } from "./festive-appearance";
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
          "Sneh a girlanda na domovskej stránke. Zobrazí sa len keď admin zapne vianočnú tému.",
      },
    },
  },
  decorators: [
    (Story) => (
      <FestiveAppearanceProvider initialEnabled={true}>
        <div className="relative min-h-[28rem] overflow-hidden border border-rule bg-paper dark:border-white/10">
          <p className="relative z-10 px-8 pt-16 font-display text-4xl tracking-tight text-ink">
            SPST Knižnica
          </p>
          <p className="relative z-10 mt-3 max-w-md px-8 text-sm text-muted-foreground">
            Vianočná vrstva na landing page — sneh, svetlá a mäkký glow.
          </p>
          <Story />
        </div>
      </FestiveAppearanceProvider>
    ),
  ],
} satisfies Meta<typeof FestiveHomeSnow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Domov: Story = {
  name: "Domov · sezóna",
};
