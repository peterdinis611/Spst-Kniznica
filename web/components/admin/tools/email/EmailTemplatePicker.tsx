"use client";

import Button from "@mui/material/Button";

export type EmailTemplateListItem = {
  id: string;
  name: string;
};

type EmailTemplatePickerProps = {
  items: readonly EmailTemplateListItem[];
  activeId: string | null;
  onNew: () => void;
  onOpen: (id: string) => void;
};

export function EmailTemplatePicker({
  items,
  activeId,
  onNew,
  onOpen,
}: EmailTemplatePickerProps) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <Button
        size="small"
        variant={activeId ? "outlined" : "contained"}
        color="secondary"
        onClick={onNew}
        sx={{ borderRadius: 0 }}
      >
        Nová
      </Button>
      {items.map((item) => (
        <Button
          key={item.id}
          size="small"
          variant={item.id === activeId ? "contained" : "outlined"}
          color="secondary"
          onClick={() => onOpen(item.id)}
          sx={{ borderRadius: 0 }}
        >
          {item.name}
        </Button>
      ))}
    </div>
  );
}
