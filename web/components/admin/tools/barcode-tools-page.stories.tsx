import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";
import { sampleBookingPage, sampleCopyLookup } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { BarcodeToolsPage } from "./BarcodeToolsPage";

const meta = {
  title: "Admin/Tools/BarcodeToolsPage",
  component: BarcodeToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/books/copies/lookup": sampleCopyLookup,
      "/api/bookings": sampleBookingPage,
    }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof BarcodeToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Scanner: Story = {
  name: "Skener",
};

export const FoundCopy: Story = {
  name: "Nájdený výtlačok",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(
      await canvas.findByLabelText(/inventár \/ barcode/i),
      "INV-1984-01",
    );
    await userEvent.click(await canvas.findByRole("button", { name: /^nájsť$/i }));
    await canvas.findByText("1984");
  },
};
