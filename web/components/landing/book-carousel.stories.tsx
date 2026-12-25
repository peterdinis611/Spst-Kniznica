import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleCarouselBooks } from "@/.storybook/fixtures";
import { BookCarousel } from "./BookCarousel";

const meta = {
  title: "Landing/BookCarousel",
  component: BookCarousel,
  tags: ["autodocs"],
  args: {
    books: sampleCarouselBooks,
  },
  parameters: {
    layout: "fullscreen",
    nextjs: { appDirectory: true },
    docs: {
      description: {
        component:
          "3D karusel kníh (Three.js). Ťahaj do strán, klik otvorí detail. Prázdny zoznam nič nevykreslí.",
      },
    },
  },
} satisfies Meta<typeof BookCarousel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const JednaKniha: Story = {
  name: "Jedna kniha",
  args: {
    books: sampleCarouselBooks.slice(0, 1),
  },
};
