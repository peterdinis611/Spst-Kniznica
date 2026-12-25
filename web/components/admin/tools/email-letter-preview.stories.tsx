import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmailLetterPreview } from "./email/EmailLetterPreview";

const safeHtml = `<p>Ahoj {{BorrowerName}},</p><p>titul <strong>{{BookTitle}}</strong> treba vrátiť do {{DueDate}}.</p>`;

const meta = {
  title: "Admin/Tools/EmailLetterPreview",
  component: EmailLetterPreview,
  tags: ["autodocs"],
  args: {
    subject: "Pripomienka: {{BookTitle}}",
    html: safeHtml,
    testTo: "knihovna@spst.sk",
    usedTokens: ["BorrowerName", "BookTitle", "DueDate"],
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Obálka s vzorovými tokenmi, prepínač list / telefón a iframe náhľad. Nebezpečné HTML náhľad zablokuje.",
      },
    },
  },
} satisfies Meta<typeof EmailLetterPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const VzorovyList: Story = {
  name: "Vzorový list",
};

export const NebezpecnyObsah: Story = {
  name: "Nepovolený obsah",
  args: {
    html: `<p>Ahoj</p><script>alert(1)</script>`,
    usedTokens: [],
  },
};
