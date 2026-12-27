"use client";

import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { Sparkles } from "@/components/icons";
import { destroyAdminTour, startAdminTour } from "@/lib/tour/admin-tour";

export function AdminTourTrigger() {
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}`;

  useEffect(() => {
    if (routeKey.length === 0) return;
    destroyAdminTour();
  }, [routeKey]);

  return (
    <Tooltip title="Prehliadka administrácie">
      <IconButton
        type="button"
        color="inherit"
        data-tour="admin-tour-trigger"
        aria-label="Spustiť prehliadku administrácie"
        onClick={() => void startAdminTour()}
        sx={{ borderRadius: 0 }}
      >
        <Sparkles className="size-4 text-sage" aria-hidden />
      </IconButton>
    </Tooltip>
  );
}
