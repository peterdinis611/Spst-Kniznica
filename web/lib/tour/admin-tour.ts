"use client";

import type { DriveStep, Driver } from "driver.js";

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

export function isTourTargetVisible(selector: string): boolean {
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function visibleAdminTourSteps(
  steps: Array<DriveStep & { element: string }> = CANDIDATE_STEPS,
): Array<DriveStep & { element: string }> {
  return steps.filter((step) => isTourTargetVisible(step.element));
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
    .querySelectorAll(
      ".driver-overlay, .driver-active-element, .driver-popover",
    )
    .forEach((el) => {
      el.remove();
    });
  document.body.classList.remove("driver-active");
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

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  activeTour = driver({
    showProgress: true,
    animate: !reduceMotion,
    allowClose: true,
    overlayOpacity: 0.55,
    stagePadding: 8,
    stageRadius: 2,
    popoverClass: "spst-driver-theme",
    nextBtnText: "Ďalej",
    prevBtnText: "Späť",
    doneBtnText: "Hotovo",
    progressText: "{{current}} / {{total}}",
    steps,
    onDestroyed: () => {
      activeTour = null;
      markAdminTourSeen();
    },
  });

  activeTour.drive();
}
