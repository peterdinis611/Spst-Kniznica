import type { ReactNode } from "react";
import type { SileoOptions, SileoPosition } from "sileo";
import { sileo } from "sileo";
import { ToastBody } from "@/components/toast/ToastBody";
import type {
  ToastBookInfo,
  ToastBookMotion,
  ToastMetaItem,
} from "@/components/toast/ToastBook";
import type { ToastIconName } from "@/lib/toast-icons";
import { resolveToastIcon, toastIcons } from "@/lib/toast-icons";

export type {
  SileoButton,
  SileoOptions,
  SileoPosition,
  SileoState,
  SileoStyles,
} from "sileo";
export {
  toastIcons,
  toastSvg,
  resolveToastIcon,
} from "@/lib/toast-icons";
export type { ToastIconName } from "@/lib/toast-icons";
export type {
  ToastBookInfo,
  ToastBookMotion,
  ToastMetaItem,
} from "@/components/toast/ToastBook";

export { sileo };

const FILL = {
  ink: "#0e1a24",
  paper: "#f7f3ea",
  sage: "#4d7356",
  clay: "#c97d4a",
  rose: "#b54a4a",
  sky: "#2f5f7a",
} as const;

export type ToastInput = Omit<SileoOptions, "title" | "description" | "icon"> & {
  title: string;
  description?: ReactNode | string;
  /** Vlastná SVG / React ikona v badge. `null` skryje ikonu. */
  icon?: ReactNode | null;
  /** Predpripravená animovaná SVG ikona podľa mena. */
  iconName?: ToastIconName;
  /** Mini kniha + názov/autor v rozbalenom toaste. */
  book?: ToastBookInfo;
  /** Krátke štítky (termín, pozícia, zoznam…). */
  meta?: ToastMetaItem[];
};

export type DomainToastFields = {
  title?: string;
  description?: string;
  book?: ToastBookInfo;
  meta?: ToastMetaItem[];
};

function pickIcon(
  input: ToastInput,
  fallback: ReactNode,
): ReactNode | null | undefined {
  if (input.icon !== undefined) return input.icon;
  if (input.iconName) return resolveToastIcon(input.iconName);
  return fallback;
}

function composeDescription(input: ToastInput): ReactNode | string | undefined {
  if (!input.book && !input.meta?.length) return input.description;
  return (
    <ToastBody
      book={input.book}
      meta={input.meta}
      message={input.description}
    />
  );
}

function withDefaults(
  input: ToastInput,
  defaults: Partial<SileoOptions> & { icon: ReactNode },
): SileoOptions {
  const {
    iconName: _iconName,
    book,
    meta: _meta,
    description: _description,
    ...rest
  } = input;
  const rich = Boolean(book || input.meta?.length);
  return {
    duration: rich ? 8400 : 6200,
    roundness: 18,
    // Expand soon so description animates in; collapse late for a calm read.
    autopilot: rich
      ? { expand: 360, collapse: 5600 }
      : { expand: 420, collapse: 3400 },
    ...defaults,
    ...rest,
    description: composeDescription(input),
    icon: pickIcon(input, defaults.icon),
    styles: {
      title: "font-semibold tracking-tight!",
      description: rich
        ? "text-[13px] leading-snug opacity-100!"
        : "text-[13px] leading-snug opacity-80!",
      badge: "gap-1.5 px-2.5!",
      button: "font-medium!",
      ...defaults.styles,
      ...input.styles,
    },
  };
}

function success(input: ToastInput) {
  return sileo.success(
    withDefaults(input, {
      fill: FILL.sage,
      icon: toastIcons.success,
      styles: {
        title: "text-[#f7f3ea]!",
        description: "text-[#f7f3ea]/80!",
        badge: "bg-[#0e1a24]/25 text-[#f7f3ea]!",
      },
    }),
  );
}

function error(input: ToastInput) {
  return sileo.error(
    withDefaults(input, {
      fill: FILL.rose,
      duration: 7200,
      icon: toastIcons.error,
      styles: {
        title: "text-[#f7f3ea]!",
        description: "text-[#f7f3ea]/85!",
        badge: "bg-[#0e1a24]/30 text-[#f7f3ea]!",
      },
    }),
  );
}

function warning(input: ToastInput) {
  return sileo.warning(
    withDefaults(input, {
      fill: FILL.clay,
      icon: toastIcons.warning,
      styles: {
        title: "text-[#0e1a24]!",
        description: "text-[#0e1a24]/75!",
        badge: "bg-[#0e1a24]/12 text-[#0e1a24]!",
      },
    }),
  );
}

function info(input: ToastInput) {
  return sileo.info(
    withDefaults(input, {
      fill: FILL.sky,
      icon: toastIcons.info,
      styles: {
        title: "text-[#f7f3ea]!",
        description: "text-[#f7f3ea]/80!",
        badge: "bg-[#0e1a24]/25 text-[#f7f3ea]!",
      },
    }),
  );
}

function library(input: ToastInput) {
  return sileo.show(
    withDefaults(input, {
      fill: FILL.ink,
      icon: toastIcons.library,
      styles: {
        title: "text-[#f7f3ea]!",
        description: "text-[#f7f3ea]/75!",
        badge: "bg-[#4d7356]/35 text-[#d8e8d4]!",
      },
    }),
  );
}

function action(
  input: ToastInput & {
    button: NonNullable<SileoOptions["button"]>;
  },
) {
  return sileo.action(
    withDefaults(input, {
      fill: FILL.ink,
      duration: null,
      icon: toastIcons.action,
      styles: {
        title: "text-[#f7f3ea]!",
        description: "text-[#f7f3ea]/75!",
        badge: "bg-[#4d7356]/40 text-[#d8e8d4]!",
        button: "bg-[#4d7356] text-[#f7f3ea] hover:bg-[#3d5c45]!",
      },
    }),
  );
}

type PromiseMessages<T> = {
  loading: ToastInput;
  success: ToastInput | ((data: T) => ToastInput);
  error: ToastInput | ((err: unknown) => ToastInput);
  position?: SileoPosition;
};

function resolveMessage<T>(
  message: ToastInput | ((value: T) => ToastInput),
  value: T,
): ToastInput {
  return typeof message === "function" ? message(value) : message;
}

function promise<T>(
  work: Promise<T> | (() => Promise<T>),
  messages: PromiseMessages<T>,
) {
  return sileo.promise(work, {
    position: messages.position,
    loading: withDefaults(messages.loading, {
      fill: FILL.ink,
      duration: null,
      icon: toastIcons.loading,
      styles: {
        title: "text-[#f7f3ea]!",
        description: "text-[#f7f3ea]/70!",
        badge: "bg-white/10 text-[#f7f3ea]!",
      },
    }),
    success: (data) =>
      withDefaults(resolveMessage(messages.success, data), {
        fill: FILL.sage,
        icon: toastIcons.success,
        styles: {
          title: "text-[#f7f3ea]!",
          description: "text-[#f7f3ea]/80!",
          badge: "bg-[#0e1a24]/25 text-[#f7f3ea]!",
        },
      }),
    error: (err) =>
      withDefaults(resolveMessage(messages.error, err), {
        fill: FILL.rose,
        duration: 7200,
        icon: toastIcons.error,
        styles: {
          title: "text-[#f7f3ea]!",
          description: "text-[#f7f3ea]/85!",
          badge: "bg-[#0e1a24]/30 text-[#f7f3ea]!",
        },
      }),
  });
}

type DomainKind = "success" | "info" | "library" | "warning";

function showKind(kind: DomainKind, input: ToastInput) {
  switch (kind) {
    case "success":
      return success(input);
    case "info":
      return info(input);
    case "library":
      return library(input);
    case "warning":
      return warning(input);
  }
}

function domainToast(
  fallbackTitle: string,
  iconName: ToastIconName,
  kind: DomainKind,
  motion: ToastBookMotion,
  titleOrOpts?: string | DomainToastFields,
  description?: string,
) {
  const fields: DomainToastFields =
    titleOrOpts && typeof titleOrOpts === "object"
      ? titleOrOpts
      : { title: titleOrOpts, description };
  return showKind(kind, {
    title: fields.title ?? fallbackTitle,
    description: fields.description,
    iconName,
    book: fields.book ? { motion, ...fields.book } : undefined,
    meta: fields.meta,
  });
}

/** Doménové skratky s predvolenými SVG ikonami a voliteľnou knižnou kartou. */
const domain = {
  reserved: (
    titleOrOpts?: string | DomainToastFields,
    description?: string,
  ) =>
    domainToast(
      "Rezervácia vystavená",
      "book",
      "success",
      "shelve",
      titleOrOpts,
      description,
    ),
  renewed: (
    titleOrOpts?: string | DomainToastFields,
    description?: string,
  ) =>
    domainToast(
      "Termín predĺžený",
      "renew",
      "success",
      "flip",
      titleOrOpts,
      description,
    ),
  cancelled: (
    titleOrOpts?: string | DomainToastFields,
    description?: string,
  ) =>
    domainToast(
      "Lístok zrušený",
      "cancel",
      "info",
      "return",
      titleOrOpts,
      description,
    ),
  returned: (
    titleOrOpts?: string | DomainToastFields,
    description?: string,
  ) =>
    domainToast(
      "Kniha vrátená",
      "checkStack",
      "success",
      "return",
      titleOrOpts,
      description,
    ),
  favorited: (
    titleOrOpts?: string | DomainToastFields,
    description?: string,
  ) =>
    domainToast(
      "Pridané medzi obľúbené",
      "heart",
      "library",
      "open",
      titleOrOpts,
      description,
    ),
  copied: (titleOrOpts?: string | DomainToastFields, description?: string) =>
    domainToast(
      "Skopírované",
      "copy",
      "info",
      "flip",
      titleOrOpts,
      description,
    ),
  scanned: (titleOrOpts?: string | DomainToastFields, description?: string) =>
    domainToast(
      "Kód načítaný",
      "scan",
      "success",
      "flip",
      titleOrOpts,
      description,
    ),
  offline: (titleOrOpts?: string | DomainToastFields, description?: string) =>
    domainToast(
      "Ste offline",
      "offline",
      "warning",
      "return",
      titleOrOpts,
      description,
    ),
  dueSoon: (titleOrOpts?: string | DomainToastFields, description?: string) =>
    domainToast(
      "Blíži sa termín",
      "clock",
      "warning",
      "flip",
      titleOrOpts,
      description,
    ),
  welcome: (titleOrOpts?: string | DomainToastFields, description?: string) =>
    domainToast(
      "Vitaj v knižnici",
      "spark",
      "library",
      "open",
      titleOrOpts,
      description,
    ),
} as const;

/** Brandované toast API pre SPST knižnicu (animované SVG ikony v badge). */
export const toast = {
  success,
  error,
  warning,
  info,
  library,
  action,
  promise,
  ...domain,
  dismiss: sileo.dismiss,
  clear: sileo.clear,
  show: sileo.show,
};
