import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";
import { sampleCopyLabels } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { LabelsToolsPage } from "./LabelsToolsPage";

const meta = {
  title: "Admin/Tools/LabelsToolsPage",
  component: LabelsToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/books/labels": sampleCopyLabels }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof LabelsToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Form: Story = {
  name: "Prázdny formulár",
};

export const Printed: Story = {
  name: "Pripravené štítky",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: /pripraviť štítky/i }),
    );
    await canvas.findByText("INV-1984-01");
  },
};
