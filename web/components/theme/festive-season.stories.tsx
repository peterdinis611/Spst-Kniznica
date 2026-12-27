import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { FestiveAppearanceProvider } from "./festive-appearance";
import { FestiveSeason } from "./festive-season";

const meta = {
  title: "Theme/FestiveSeason",
  component: FestiveSeason,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Nastaví triedu `christmas` na `<html>` podľa admin prepínača. Predvolene je vianočná téma vypnutá.",
      },
    },
  },
} satisfies Meta<typeof FestiveSeason>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predvolena: Story = {
  name: "Predvolená téma",
  render: () => (
    <FestiveAppearanceProvider initialEnabled={false}>
      <FestiveSeason />
      <p className="font-display text-2xl tracking-tight text-ink">
        Predvolená téma — html.christmas ostáva vypnuté.
      </p>
    </FestiveAppearanceProvider>
  ),
};

export const Vianocna: Story = {
  name: "Vianočná téma",
  render: () => (
    <FestiveAppearanceProvider initialEnabled={true}>
      <FestiveSeason />
      <p className="font-display text-2xl tracking-tight text-ink">
        Admin zapol vianočnú tému — html.christmas je zapnuté.
      </p>
    </FestiveAppearanceProvider>
  ),
};
