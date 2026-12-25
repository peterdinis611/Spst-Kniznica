import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleBook } from "@/.storybook/fixtures";
import { BookOnlineLinks } from "./BookOnlineLinks";

const meta = {
  title: "Admin/BookOnlineLinks",
  component: BookOnlineLinks,
  tags: ["autodocs"],
  args: {
    isbn: sampleBook.isbn,
    title: sampleBook.title,
    author: sampleBook.author,
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Odkazy na Open Library, Google Books a WorldCat podľa ISBN alebo názvu + autora.",
      },
    },
  },
} satisfies Meta<typeof BookOnlineLinks>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PodlaIsbn: Story = {
  name: "Podľa ISBN",
};

export const PodlaNazvu: Story = {
  name: "Podľa názvu",
  args: {
    isbn: null,
  },
};

export const Prazdne: Story = {
  name: "Bez údajov",
  args: {
    isbn: null,
    title: null,
    author: null,
  },
  render: (args) => (
    <>
      <BookOnlineLinks {...args} />
      <p className="text-sm text-muted-foreground">
        Bez ISBN, názvu aj autora sa odkazy nevykreslia.
      </p>
    </>
  ),
};
