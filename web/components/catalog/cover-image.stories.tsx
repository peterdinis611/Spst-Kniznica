import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { CoverImage, CoverImagePlaceholder } from "./CoverImage";

const meta = {
  title: "Catalog/CoverImage",
  component: CoverImage,
  tags: ["autodocs"],
  args: {
    src: "https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg",
    alt: "Obálka: 1984",
    title: "1984",
    author: "George Orwell",
    className: "w-[12rem]",
  },
  decorators: [
    (Story) => (
      <div className="mx-auto w-[12rem] bg-paper p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CoverImage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Fotografia: Story = {};

export const PlatnaPriNacitani: Story = {
  render: () => (
    <div className="cover-image w-full">
      <CoverImagePlaceholder title="1984" author="George Orwell" />
    </div>
  ),
};

export const Compact: Story = {
  args: {
    compact: true,
    className: "h-16 w-11 border border-rule",
    alt: "",
  },
};

export const ChybajucaObalka: Story = {
  args: {
    src: "https://covers.openlibrary.org/b/isbn/9780990000001-L.jpg",
    title: "All the Pretty People",
    author: "Barbara Freethy",
    fallback: (
      <CoverImagePlaceholder
        title="All the Pretty People"
        author="Barbara Freethy"
        failed
      />
    ),
  },
};
