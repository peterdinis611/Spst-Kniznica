import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { sampleDiscoverySnapshot } from "@/.storybook/fixtures";
import { withAdminShell } from "@/.storybook/admin-decorators";
import { withMockApi } from "@/.storybook/mock-api";
import { SeoDiscoveryPage } from "./SeoDiscoveryPage";

const meta = {
  title: "Admin/Tools/SeoDiscoveryPage",
  component: SeoDiscoveryPage,
  tags: ["autodocs"],
  decorators: [
    withMockApi({ "/api/seo-discovery": sampleDiscoverySnapshot }),
    withAdminShell(),
  ],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof SeoDiscoveryPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Hits: Story = {
  name: "Hity od štartu procesu",
};
