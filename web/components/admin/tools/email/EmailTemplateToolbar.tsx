"use client";

import Button from "@mui/material/Button";

type EmailTemplateToolbarProps = {
  busy: boolean;
  canDelete: boolean;
  onSave: () => void;
  onDelete: () => void;
};

export function EmailTemplateToolbar({
  busy,
  canDelete,
  onSave,
  onDelete,
}: EmailTemplateToolbarProps) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button
        variant="contained"
        color="secondary"
        disabled={busy}
        onClick={onSave}
        sx={{ borderRadius: 0 }}
      >
        Uložiť
      </Button>
      <Button
        variant="outlined"
        color="error"
        disabled={busy || !canDelete}
        onClick={onDelete}
        sx={{ borderRadius: 0 }}
      >
        Zmazať
      </Button>
    </div>
  );
}
