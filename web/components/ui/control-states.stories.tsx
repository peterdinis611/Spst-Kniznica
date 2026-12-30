import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { Input } from "./input";
import { Label } from "./label";
import { Textarea } from "./textarea";

const meta = {
  title: "UI/InteractionStates",
  tags: ["autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Gallery: Story = {
  render: () => (
    <div className="grid max-w-xl gap-8">
      <section className="space-y-3">
        <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
          Tlačidlá
        </p>
        <div className="flex flex-wrap gap-3">
          <Button>Požičať knihu</Button>
          <Button variant="outline">Zrušiť</Button>
          <Button disabled>Nedostupné</Button>
        </div>
      </section>
      <section className="space-y-3">
        <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
          Polia
        </p>
        <div className="space-y-2">
          <Label htmlFor="state-search">Hľadať</Label>
          <Input id="state-search" placeholder="Názov, autor, ISBN…" />
          <Input disabled defaultValue="Len na čítanie" />
        </div>
        <Textarea placeholder="Poznámka k rezervácii…" />
        <Textarea disabled defaultValue="Túto poznámku už nie je možné upraviť." />
      </section>
      <section className="space-y-3">
        <p className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
          Checkboxy
        </p>
        <div className="flex flex-col gap-3">
          <Label>
            <Checkbox defaultChecked /> Len dostupné
          </Label>
          <Label>
            <Checkbox /> Vrátane vypožičaných
          </Label>
          <Label>
            <Checkbox disabled defaultChecked /> Zamknuté
          </Label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" defaultChecked /> Natívny checkbox
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" disabled /> Natívny disabled
          </label>
        </div>
      </section>
    </div>
  ),
};
