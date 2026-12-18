"use client";

import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";

const fieldSx = { "& .MuiOutlinedInput-root": { borderRadius: 0 } };

type EmailTestSendProps = {
  busy: boolean;
  testTo: string;
  onChange: (value: string) => void;
  onSend: () => void;
};

export function EmailTestSend({
  busy,
  testTo,
  onChange,
  onSend,
}: EmailTestSendProps) {
  return (
    <div className="mt-3 grid gap-2">
      <TextField
        size="small"
        fullWidth
        label="Skúška na adresu"
        value={testTo}
        onChange={(e) => onChange(e.target.value)}
        sx={fieldSx}
      />
      <Button
        variant="outlined"
        disabled={busy || !testTo.trim()}
        onClick={onSend}
        sx={{ borderRadius: 0 }}
      >
        Poslať skúšku
      </Button>
    </div>
  );
}

export { fieldSx as emailFieldSx };
