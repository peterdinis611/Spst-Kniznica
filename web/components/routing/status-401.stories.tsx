import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Status401Page } from "./Status401Client";

const meta = {
  title: "Routing/Status401Page",
  component: Status401Page,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: "/401",
        query: {},
      },
    },
    docs: {
      description: {
        component:
          "Klientska 401 stránka. Query `next` sa bezpečne prenesie do odkazu na prihlásenie.",
      },
    },
  },
} satisfies Meta<typeof Status401Page>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SNavratom: Story = {
  name: "S návratom na katalóg",
  parameters: {
    nextjs: {
      navigation: {
        pathname: "/401",
        query: { next: "/books" },
      },
    },
  },
};
