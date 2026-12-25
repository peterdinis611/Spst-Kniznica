import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  emptyReaderCalendar,
  sampleReaderCalendar,
} from "@/.storybook/fixtures";
import { LoanCalendar } from "./LoanCalendar";

const meta = {
  title: "Catalog/LoanCalendar",
  component: LoanCalendar,
  tags: ["autodocs"],
  args: {
    calendar: sampleReaderCalendar,
    openingHours: "Po–Pi 7:30–14:00",
    compact: false,
  },
  parameters: {
    layout: "padded",
    nextjs: { appDirectory: true },
    docs: {
      description: {
        component:
          "Termínový lístok čitateľa: počet požičaných kníh, mesačná mriežka vrátenia a zoznam otvorených výpožičiek. Predĺženie v Storybooku zlyhá bez API.",
      },
    },
  },
} satisfies Meta<typeof LoanCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OtvoreneTerminy: Story = {
  name: "Otvorené termíny",
};

export const Kompakt: Story = {
  name: "Kompakt v knižnici",
  args: {
    compact: true,
  },
};

export const Prazdny: Story = {
  name: "Bez výpožičiek",
  args: {
    calendar: emptyReaderCalendar,
    openingHours: null,
  },
};
