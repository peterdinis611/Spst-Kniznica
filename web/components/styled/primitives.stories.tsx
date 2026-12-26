import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  AccentFill,
  AccentGradient,
  DotGridOverlay,
  RuleDotGrid,
  ShadeOverlay,
} from "./primitives";

function PrimitivesPreview() {
  return (
    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <AccentFill $color="#4d7356" className="flex h-24 items-center justify-center text-sm text-white">
        AccentFill
      </AccentFill>
      <AccentGradient $from="#4d7356" $to="#d8e8d4" className="h-24" />
      <DotGridOverlay className="flex h-24 items-center justify-center border border-rule text-sm">
        DotGridOverlay
      </DotGridOverlay>
      <RuleDotGrid className="flex h-24 items-center justify-center border border-rule text-sm">
        RuleDotGrid
      </RuleDotGrid>
      <div className="relative h-24 bg-ink">
        <ShadeOverlay className="absolute inset-0" />
      </div>
    </div>
  );
}

const meta = {
  title: "Styled/Primitives",
  tags: ["autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Palette: Story = {
  name: "Akcenty a mriežky",
  render: () => <PrimitivesPreview />,
};
