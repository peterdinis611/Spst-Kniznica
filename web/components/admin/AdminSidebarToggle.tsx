"use client";

import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { useSidebarState } from "react-admin";

export function AdminSidebarToggle() {
  const [open, setOpen] = useSidebarState();
  const label = open ? "Zbaliť menu" : "Rozbaliť menu";

  return (
    <div
      className={[
        "flex items-center border-b border-rule",
        open ? "justify-between gap-2 px-2 py-1.5" : "justify-center px-1 py-1.5",
      ].join(" ")}
      data-tour="admin-menu-toggle"
    >
      {open ? (
        <span className="pl-1 font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
          Menu
        </span>
      ) : null}
      <Tooltip title={label}>
        <IconButton
          type="button"
          color="inherit"
          aria-label={label}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          sx={{ borderRadius: 0 }}
        >
          {open ? (
            <ChevronLeftIcon fontSize="small" />
          ) : (
            <ChevronRightIcon />
          )}
        </IconButton>
      </Tooltip>
    </div>
  );
}
