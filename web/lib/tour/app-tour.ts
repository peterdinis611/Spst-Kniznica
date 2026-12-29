"use client";

import type { DriveStep, Driver } from "driver.js";
import {
  prefersReducedMotion,
  settleTourOverlay,
  tourPopoverChrome,
  visibleTourSteps,
} from "@/lib/tour/tour-chrome";

export const TOUR_SEEN_KEY = "spst-app-tour-seen";

const CANDIDATE_STEPS: Array<DriveStep & { element: string }> = [
  {
    element: '[data-tour="brand"]',
    popover: {
      title: "SPST Knižnica",
      description:
        "Otvorená kniha a názov ťa vždy vrátia na úvod. Odtiaľ ideš do fondu, k autorom aj k výpožičkám.",
      side: "bottom",
      align: "start",
      showButtons: ["next", "close"],
    },
  },
  {
    element: '[data-tour="nav"]',
    popover: {
      title: "Navigácia fondu",
      description:
        "Katalóg, autori a kategórie sú v lište. Po prihlásení pribudne výpožičný pult a tvoja knižnica.",
      side: "bottom",
      align: "center",
    },
  },
  {
    element: '[data-tour="mobile-menu"]',
    popover: {
      title: "Menu na menšej obrazovke",
      description:
        "Hamburger otvorí katalóg, autorov, kategórie aj prehliadku. Na širokom monitore je navigácia rovno v lište.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="hero-search"]',
    popover: {
      title: "Hľadanie z úvodu",
      description:
        "Napíš názov, autora alebo vydanie a Enter ťa hodí rovno do katalógu s výsledkami.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="hero-catalog"]',
    popover: {
      title: "Celý fond",
      description:
        "Preskúmať katalóg otvorí všetky tituly. Filtre, dostupnosť a detail knihy sú až tam.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="hero-shelf"]',
    popover: {
      title: "Polica na úvode",
      description:
        "Obálky sa dajú nakloniť myšou. Klik otvorí detail titulu, ak je kniha vo fonde.",
      side: "left",
      align: "center",
    },
  },
  {
    element: '[data-tour="trending"]',
    popover: {
      title: "Populárne tituly",
      description:
        "Karusel ukáže, čo sa práve číta. Šípkami listuješ a karta ťa vezme na knihu.",
      side: "top",
      align: "start",
    },
  },
  {
    element: '[data-tour="genres"]',
    popover: {
      title: "Žánre podľa nálady",
      description:
        "Prepni tematickú radu a uvidíš štyri tituly. Všetky kategórie sú pod odkazom Všetky.",
      side: "top",
      align: "start",
    },
  },
  {
    element: '[data-tour="how-to"]',
    popover: {
      title: "Od otázky k lístku",
      description:
        "Tri kroky: nájsť titul, otvoriť detail a po prihlásení vystaviť rezerváciu na výpožičnom pulte.",
      side: "top",
      align: "start",
    },
  },
  {
    element: '[data-tour="faq"]',
    popover: {
      title: "Časté otázky",
      description:
        "Účet, rezervácia, vypožičaná kniha a mapa školy. Odpoveď rozbalíš kliknutím na otázku.",
      side: "top",
      align: "start",
    },
  },
  {
    element: '[data-tour="catalog-search"]',
    popover: {
      title: "Vyhľadávanie v katalógu",
      description:
        "Hľadaj podľa názvu, autora alebo témy. Výsledky sa zužujú spolu s filtrami vľavo.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="books-facets"]',
    popover: {
      title: "Filtre fondu",
      description:
        "Kategóriu a dostupnosť prepneš jedným klikom. Autor, rok, jazyk a trakt sú v ďalšom dialógu.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="authors-alphabet"]',
    popover: {
      title: "Register autorov",
      description:
        "Abeceda skočí na priezvisko. Karta autora otvorí profil a tituly, ktoré škola má vo fonde.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="categories-register"]',
    popover: {
      title: "Tematické rady",
      description:
        "Kategórie sú police fondu. Každá má vlastnú stránku s knihami, ktoré do nej patria.",
      side: "bottom",
      align: "start",
    },
  },
  {
    element: '[data-tour="theme"]',
    popover: {
      title: "Svetlo a tma",
      description:
        "Prepni papier a atrament podľa miestnosti. Kontrast a farby ostanú čitateľné v oboch režimoch.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="auth"]',
    popover: {
      title: "Školský účet",
      description:
        "Prihlásenie cez Entra otvorí rezervácie, lístky a výpožičný pult pod tvojím menom.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="tour-trigger"]',
    popover: {
      title: "Prehliadka kedykoľvek",
      description:
        "Sprievodcu spustíš znova iskrou v hlavičke. Na mobile je v menu pod tlačidlom Tour.",
      side: "bottom",
      align: "end",
    },
  },
];

const STEP_KICKERS: Record<string, string> = {
  '[data-tour="brand"]': "Značka",
  '[data-tour="nav"]': "Orientácia",
  '[data-tour="mobile-menu"]': "Orientácia",
  '[data-tour="hero-search"]': "Úvod",
  '[data-tour="hero-catalog"]': "Úvod",
  '[data-tour="hero-shelf"]': "Úvod",
  '[data-tour="trending"]': "Fond",
  '[data-tour="genres"]': "Žánre",
  '[data-tour="how-to"]': "Postup",
  '[data-tour="faq"]': "Pomoc",
  '[data-tour="catalog-search"]': "Katalóg",
  '[data-tour="books-facets"]': "Katalóg",
  '[data-tour="authors-alphabet"]': "Autori",
  '[data-tour="categories-register"]': "Kategórie",
  '[data-tour="theme"]': "Vzhľad",
  '[data-tour="auth"]': "Účet",
  '[data-tour="tour-trigger"]': "Návrat",
};

export function markTourSeen() {
  try {
    window.localStorage.setItem(TOUR_SEEN_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function hasSeenTour(): boolean {
  try {
    return window.localStorage.getItem(TOUR_SEEN_KEY) === "1";
  } catch {
    return true;
  }
}

export function visibleAppTourSteps(
  steps: Array<DriveStep & { element: string }> = CANDIDATE_STEPS,
) {
  return visibleTourSteps(steps);
}

let activeTour: Driver | null = null;

function clearTourDom() {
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

/** Destroy leftover overlay (e.g. after navigation). */
export function destroyAppTour() {
  if (!activeTour) {
    clearTourDom();
    return;
  }
  try {
    activeTour.destroy();
  } catch {
    /* ignore */
  }
  activeTour = null;
  clearTourDom();
}

/** Load driver.js only when the tour starts — keeps it out of the header chunk. */
export async function startAppTour() {
  if (typeof window === "undefined") return;

  destroyAppTour();

  const steps = visibleAppTourSteps();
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
    stagePadding: 12,
    stageRadius: 6,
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
    onPopoverRender: tourPopoverChrome(steps, STEP_KICKERS),
    onDestroyed: () => {
      activeTour = null;
      document.body.classList.remove("spst-tour-running");
      markTourSeen();
    },
  });

  activeTour.drive();
  settleTourOverlay(reduceMotion);
}
