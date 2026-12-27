import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SileoToaster } from "./SileoToaster";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";

const sampleToastBook = {
  title: "1984",
  author: "George Orwell",
  accent: "#4d7356",
  secondary: "#d8e8d4",
};

function ToastDemo() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        type="button"
        className="rounded-none bg-accent text-accent-foreground hover:bg-accent-deep"
        onClick={() =>
          toast.success({
            title: "Rezervácia uložená",
            description: "Lístok nájdeš v časti Moja knižnica.",
          })
        }
      >
        Úspech
      </Button>
      <Button
        type="button"
        variant="outline"
        className="rounded-none border-rule"
        onClick={() =>
          toast.warning({
            title: "Blíži sa termín",
            description: "Vráť Process do piatku, aby si nestratil výpožičku.",
          })
        }
      >
        Upozornenie
      </Button>
      <Button
        type="button"
        variant="outline"
        className="rounded-none border-rule"
        onClick={() =>
          toast.library({
            title: "Vitaj v knižnici",
            description: "Turnus s fondom 2 400 titulov je otvorený.",
            iconName: "spark",
          })
        }
      >
        Knižnica
      </Button>
      <Button
        type="button"
        className="rounded-none bg-ink text-paper hover:bg-ink/90"
        onClick={() =>
          toast.reserved({
            description: "Lístok nájdeš v časti Moja knižnica.",
            book: sampleToastBook,
            meta: [
              { label: "Termín", value: "10. 1. 2027" },
              { label: "Lístok", value: "a1b2c3d4" },
            ],
          })
        }
      >
        Kniha · rezervácia
      </Button>
      <Button
        type="button"
        variant="outline"
        className="rounded-none border-rule"
        onClick={() =>
          toast.favorited({
            description: "Nájdeš ho v Mojej knižnici medzi obľúbenými.",
            book: {
              title: "Malý princ",
              author: "Antoine de Saint-Exupéry",
              accent: "#c97d4a",
              secondary: "#efe8dc",
            },
          })
        }
      >
        Kniha · obľúbené
      </Button>
      <Button
        type="button"
        variant="outline"
        className="rounded-none border-rule"
        onClick={() =>
          toast.renewed({
            description: "Nový termín je uložený na lístku.",
            book: sampleToastBook,
            meta: [{ label: "Termín", value: "17. 1. 2027" }],
          })
        }
      >
        Kniha · predĺženie
      </Button>
      <Button
        type="button"
        variant="outline"
        className="rounded-none border-rule"
        onClick={() =>
          toast.returned({
            description: "Výtlačok je späť vo fonde.",
            book: sampleToastBook,
          })
        }
      >
        Kniha · vrátenie
      </Button>
      <SileoToaster />
    </div>
  );
}

const meta = {
  title: "Toast/SileoToaster",
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Globálny `Sileo` toaster; v aplikácii volaj `toast.*` z `@/lib/toast`. Knižné toasty nesú mini obálku, autora a meta štítky.",
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {
  name: "Interaktívne toasty",
  render: () => <ToastDemo />,
};
