import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { sampleCarouselBooks } from "@/.storybook/fixtures";
import { BookMesh } from "./BookMesh";

function MeshPreview() {
  const dragMoved = useRef(false);
  const book = sampleCarouselBooks[0];
  if (!book) return null;
  return (
    <div className="h-[28rem] bg-paper-deep">
      <Canvas camera={{ position: [0, 0.2, 4.2], fov: 35 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[2, 3, 4]} intensity={1.1} />
        <BookMesh
          book={book}
          offset={0}
          dragMoved={dragMoved}
          onSelect={() => undefined}
        />
      </Canvas>
    </div>
  );
}

const meta = {
  title: "Landing/BookMesh",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Front: Story = {
  name: "Predná strana",
  render: () => <MeshPreview />,
};
