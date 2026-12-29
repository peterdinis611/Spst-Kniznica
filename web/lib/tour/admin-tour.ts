"use client";

import type { DriveStep, Driver } from "driver.js";
import {
  prefersReducedMotion,
  settleTourOverlay,
  tourPopoverChrome,
  visibleTourSteps,
} from "@/lib/tour/tour-chrome";

export const ADMIN_TOUR_SEEN_KEY = "spst-admin-tour-seen";

const CANDIDATE_STEPS: Array<DriveStep & { element: string }> = [
  {
    element: '[data-tour="admin-menu"]',
    popover: {
      title: "Menu správy",
      description:
        "Knihy, rezervácie, denný pult, zdravie služieb a ostatné nástroje. Admin vidí aj logy, cache a vzhľad webu.",
      side: "right",
      align: "start",
      showButtons: ["next", "close"],
    },
  },
  {
    element: '[data-tour="admin-menu-toggle"]',
    popover: {
      title: "Zbaliť a otvoriť menu",
      description:
        "Šípka v ľavom menu zbalí bočný panel na ikony a znova ho rozbalí. Lišta ostáva hore aj pri scrollovaní.",
      side: "right",
      align: "start",
    },
  },
  {
    element: '[data-tour="admin-dashboard"]',
    popover: {
      title: "Prevádzkový pult",
      description:
        "Kto je prihlásený, koľko služieb je v poriadku a rýchle odkazy na katalóg aj denný pult.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="admin-tools"]',
    popover: {
      title: "Nástroje",
      description:
        "Skratky na skener, inventúru, alerty, zdravie a bránu — bez hľadania v bočnom menu.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="admin-alerts"]',
    popover: {
      title: "Alerty",
      description:
        "Degradované služby, chyby v logoch a ďalšie prevádzkové varovania. Panel otvoríš odtiaľto.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="admin-catalog"]',
    popover: {
      title: "Fond a výpožičky",
      description:
        "Živé počty kníh, dostupných titulov, rezervácií a omeškaní. Dlaždica otvorí príslušný zoznam.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="admin-page"]',
    popover: {
      title: "Aktuálna stránka",
      description:
        "Nadpis a krátky popis nástroja. Ďalšie kroky prehliadky sa ukážu, keď sú na obrazovke.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="admin-services"]',
    popover: {
      title: "Mikroslužby",
      description:
        "Živé /health, pripravenosť a odozva. Problémy sú hore; riadok rozbalí detail a logy služby.",
      side: "top",
      align: "start",
    },
  },
  {
    element: '[data-tour="admin-theme"]',
    popover: {
      title: "Svetlo / tma",
      description:
        "Prepni vzhľad pultu. Papier a atrament ostávajú rovnaké ako na webe.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="admin-tour-trigger"]',
    popover: {
      title: "Prehliadka kedykoľvek",
      description:
        "Sprievodcu administráciou spustíš znova týmto tlačidlom v hornej lište.",
      side: "bottom",
      align: "end",
    },
  },
];

export function markAdminTourSeen() {
  try {
    window.localStorage.setItem(ADMIN_TOUR_SEEN_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function hasSeenAdminTour(): boolean {
  try {
    return window.localStorage.getItem(ADMIN_TOUR_SEEN_KEY) === "1";
  } catch {
    return true;
  }
}

export { isTourTargetVisible } from "@/lib/tour/tour-chrome";

export function visibleAdminTourSteps(
  steps: Array<DriveStep & { element: string }> = CANDIDATE_STEPS,
): Array<DriveStep & { element: string }> {
  return visibleTourSteps(steps);
}

let activeTour: Driver | null = null;

export function destroyAdminTour() {
  if (!activeTour) return;
  try {
    activeTour.destroy();
  } catch {
    /* ignore */
  }
  activeTour = null;
  document
    .querySelectorAll(".driver-overlay, .driver-popover, .driver-layer")
    .forEach((el) => {
      el.remove();
    });
  document.querySelectorAll(".driver-active-element").forEach((el) => {
    el.classList.remove(
      "driver-active-element",
      "driver-active-element-raised",
      "driver-no-interaction",
    );
  });
  document.body.classList.remove(
    "driver-active",
    "driver-fade",
    "driver-no-scroll",
    "spst-tour-running",
  );
}

/** Load driver.js only when the tour starts — keeps it out of the admin chunk. */
export async function startAdminTour() {
  if (typeof window === "undefined") return;

  destroyAdminTour();

  const steps = visibleAdminTourSteps();
  if (steps.length === 0) return;

  const [{ driver }] = await Promise.all([
    import("driver.js"),
    import("driver.js/dist/driver.css"),
  ]);

  const reduceMotion = prefersReducedMotion();
  document.body.classList.add("spst-tour-running");

  activeTour = driver({
    showProgress: true,
    animate: !reduceMotion,
    duration: reduceMotion ? 0 : 420,
    smoothScroll: !reduceMotion,
    allowClose: true,
    allowKeyboardControl: true,
    overlayColor: "#0e1a24",
    overlayOpacity: 0.62,
    stagePadding: 10,
    stageRadius: 4,
    popoverClass: "spst-driver-theme",
    popoverOffset: 16,
    disableActiveInteraction: true,
    nextBtnText: "Ďalej",
    prevBtnText: "Späť",
    doneBtnText: "Hotovo",
    closeBtnLabel: "Zavrieť prehliadku",
    progressText: "{{current}} / {{total}}",
    skipMissingElement: true,
    steps,
    onPopoverRender: tourPopoverChrome(steps, {
      '[data-tour="admin-menu"]': "Menu",
      '[data-tour="admin-menu-toggle"]': "Menu",
      '[data-tour="admin-dashboard"]': "Pult",
      '[data-tour="admin-tools"]': "Pult",
      '[data-tour="admin-alerts"]': "Pult",
      '[data-tour="admin-catalog"]': "Fond",
      '[data-tour="admin-page"]': "Stránka",
      '[data-tour="admin-services"]': "Služby",
      '[data-tour="admin-theme"]': "Vzhľad",
      '[data-tour="admin-tour-trigger"]': "Návrat",
    }),
    onDestroyed: () => {
      activeTour = null;
      document.body.classList.remove("spst-tour-running");
      markAdminTourSeen();
    },
  });

  activeTour.drive();
  settleTourOverlay(reduceMotion);
}
