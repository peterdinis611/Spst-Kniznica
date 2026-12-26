"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import Button from "@mui/material/Button";
import type { ButtonProps } from "@mui/material/Button";

export function useFormPending(): boolean {
  return useFormStatus().pending;
}

export function FormPendingLabel({
  idle,
  pending,
}: {
  idle: ReactNode;
  pending: ReactNode;
}) {
  const isPending = useFormPending();
  return <>{isPending ? pending : idle}</>;
}

export function AdminFormSubmitButton({
  idle,
  pendingLabel,
  disabled,
  ...props
}: ButtonProps & {
  idle: ReactNode;
  pendingLabel: ReactNode;
}) {
  const isPending = useFormPending();
  return (
    <Button type="submit" {...props} disabled={disabled || isPending}>
      {isPending ? pendingLabel : idle}
    </Button>
  );
}
