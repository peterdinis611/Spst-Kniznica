import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import {
  sampleAlertOverview,
  sampleAlertOverviewDiskCritical,
  sampleAlertOverviewNoDisk,
} from "@/.storybook/fixtures";
import { AlertsCharts } from "./AlertsCharts";

const lightTheme = createTheme({ palette: { mode: "light" } });

const meta = {
  title: "Admin/Tools/AlertsCharts",
  component: AlertsCharts,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <ThemeProvider theme={lightTheme}>
        <Story />
      </ThemeProvider>
    ),
  ],
  args: {
    overview: sampleAlertOverview,
    diskAlert: false,
  },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Graf chýb za 24 h, rozpad podľa služby a meter obsadenia disku pre prevádzkové alerty.",
      },
    },
  },
} satisfies Meta<typeof AlertsCharts>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Prehlad: Story = {
  name: "Prehľad",
};

export const DiskKriticky: Story = {
  name: "Disk kriticky",
  args: {
    overview: sampleAlertOverviewDiskCritical,
    diskAlert: true,
  },
};

export const BezDisku: Story = {
  name: "Bez kapacity disku",
  args: {
    overview: sampleAlertOverviewNoDisk,
    diskAlert: false,
  },
};
