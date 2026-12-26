import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";
import { sampleBookExistence } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { BookExistenceLookupPage } from "./BookExistenceLookupPage";

const meta = {
  title: "Admin/Tools/BookExistenceLookupPage",
  component: BookExistenceLookupPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/books/lookup/exist": sampleBookExistence }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof BookExistenceLookupPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Form: Story = {
  name: "Dopyt",
};

export const Found: Story = {
  name: "Vo fonde aj online",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = await canvas.findByRole("textbox");
    await userEvent.type(field, "1984");
    await userEvent.click(await canvas.findByRole("button", { name: /dohľadať/i }));
    await canvas.findByText(/vo fonde/i);
  },
};
