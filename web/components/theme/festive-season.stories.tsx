import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { isFestiveSeason } from "@/lib/theme/festive";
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
          "Nastaví triedu `christmas` na `<html>` od Adventu po Troch kráľov. Samotný komponent je neviditeľný.",
      },
    },
  },
  render: () => (
    <div className="space-y-3">
      <FestiveSeason />
      <p className="font-mono text-[10px] tracking-[0.2em] text-sage uppercase">
        HTML trieda
      </p>
      <p className="font-display text-2xl tracking-tight text-ink">
        {isFestiveSeason()
          ? "Sezóna beží — html.christmas je zapnuté."
          : "Mimo sezóny — trieda christmas ostáva vypnutá."}
      </p>
    </div>
  ),
} satisfies Meta<typeof FestiveSeason>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Stav: Story = {};
