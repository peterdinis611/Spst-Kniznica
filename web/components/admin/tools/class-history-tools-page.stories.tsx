import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { userEvent, within } from "storybook/test";
import { sampleClassHistoryDto, sampleClassReport } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { ClassHistoryToolsPage } from "./ClassHistoryToolsPage";

const meta = {
  title: "Admin/Tools/ClassHistoryToolsPage",
  component: ClassHistoryToolsPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({
      "/api/bookings/history/class": sampleClassHistoryDto,
      "/api/bookings/reports/class": sampleClassReport,
    }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof ClassHistoryToolsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Form: Story = {
  name: "Zadanie triedy",
};

export const ThirdA: Story = {
  name: "Trieda 3.A",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(await canvas.findByLabelText("Trieda"), "3.A");
    await userEvent.click(await canvas.findByRole("button", { name: /zobraziť/i }));
    await canvas.findByText("Petra Čitateľová");
  },
};
