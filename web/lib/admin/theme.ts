import { bwDarkTheme, bwLightTheme } from "react-admin";
import { deepmerge } from "@mui/utils";
import type { RaThemeOptions } from "react-admin";

/**
 * shadcn B&W base + SPST library desk tokens.
 * MUI palette and styleOverrides stay hex/rgba: `alpha()` cannot parse `var(--ink)`.
 * Light = paper/ink/sage. Dark = ink navy with sage signal. Christmas palettes
 * follow the seasonal html tokens.
 */

const fonts = {
  body: 'var(--font-body-family), Sora, ui-sans-serif, system-ui, sans-serif',
  display:
    'var(--font-display-family), Fraunces, ui-serif, Georgia, serif',
  mono: 'var(--font-mono-family), "IBM Plex Mono", ui-monospace, monospace',
};

const spstTypography = {
  fontFamily: fonts.body,
  fontSize: 14,
  h1: { fontFamily: fonts.display, fontWeight: 600, letterSpacing: "-0.02em" },
  h2: { fontFamily: fonts.display, fontWeight: 600, letterSpacing: "-0.02em" },
  h3: { fontFamily: fonts.display, fontWeight: 600 },
  h4: { fontFamily: fonts.display, fontWeight: 600 },
  h5: { fontFamily: fonts.display, fontWeight: 600 },
  h6: { fontFamily: fonts.display, fontWeight: 500 },
  button: { fontWeight: 600, letterSpacing: "0.01em" },
  overline: {
    fontFamily: fonts.mono,
    fontSize: "0.68rem",
    letterSpacing: "0.18em",
  },
} satisfies NonNullable<RaThemeOptions["typography"]>;

export type AdminThemeTokens = {
  mode: "light" | "dark";
  ink: string;
  paper: string;
  paperDeep: string;
  card: string;
  rule: string;
  muted: string;
  sage: string;
  accent: string;
  onAccent: string;
  error: string;
  warning: string;
};

export const adminLightTokens: AdminThemeTokens = {
  mode: "light",
  ink: "#0e1a24",
  paper: "#f7f3ea",
  paperDeep: "#efe8dc",
  card: "#f4efe6",
  rule: "#d9d0c2",
  muted: "#5a656f",
  sage: "#5f7d5b",
  accent: "#4d7356",
  onAccent: "#f7f3ea",
  error: "#b42318",
  warning: "#c97d4a",
};

export const adminDarkTokens: AdminThemeTokens = {
  mode: "dark",
  ink: "#f0ebe3",
  paper: "#0e1a24",
  paperDeep: "#162230",
  card: "#1a2836",
  rule: "#2d3f52",
  muted: "#9aa8b5",
  sage: "#9ab896",
  accent: "#8fb896",
  onAccent: "#0e1a24",
  error: "#ff7a59",
  warning: "#e08a5a",
};

export const adminChristmasLightTokens: AdminThemeTokens = {
  mode: "light",
  ink: "#1a120e",
  paper: "#f3e6d4",
  paperDeep: "#e8d4bc",
  card: "#edd9c0",
  rule: "#c9a882",
  muted: "#6a4e3d",
  sage: "#257a42",
  accent: "#1f5c34",
  onAccent: "#fff8ee",
  error: "#c4122e",
  warning: "#d4a017",
};

export const adminChristmasDarkTokens: AdminThemeTokens = {
  mode: "dark",
  ink: "#f7ecdc",
  paper: "#0a1610",
  paperDeep: "#12241a",
  card: "#183024",
  rule: "#2f4a3a",
  muted: "#b5c9b8",
  sage: "#7dcea0",
  accent: "#e8b84a",
  onAccent: "#0a1610",
  error: "#ef4444",
  warning: "#f0c75e",
};

function mix(color: string, amount: number) {
  return `color-mix(in srgb, ${color} ${amount}%, transparent)`;
}

function hexToRgb(hex: string) {
  const raw = hex.replace("#", "");
  const value =
    raw.length === 3
      ? raw
          .split("")
          .map((part) => `${part}${part}`)
          .join("")
      : raw;
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function rgba(hex: string, alphaValue: number) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alphaValue})`;
}

function shellOverrides(tokens: AdminThemeTokens) {
  const { ink, paper, paperDeep, card, rule, muted, sage } = tokens;

  return {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: paper,
          color: ink,
        },
        "*::-webkit-scrollbar": { width: 8, height: 8 },
        "*::-webkit-scrollbar-track": {
          backgroundColor: paperDeep,
        },
        "*::-webkit-scrollbar-thumb": {
          backgroundImage: `linear-gradient(180deg, ${tokens.accent} 0%, ${tokens.warning} 48%, ${tokens.sage} 100%)`,
          border: `2px solid ${paperDeep}`,
          borderRadius: 999,
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: `${paperDeep} !important`,
          color: ink,
          boxShadow: "none",
          borderBottom: `1px solid ${rule}`,
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundImage: "none",
          backgroundColor: paperDeep,
          borderRight: `1px solid ${rule}`,
          color: ink,
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          textTransform: "none" as const,
          fontWeight: 600,
          borderRadius: 0,
        },
        outlined: {
          borderColor: rule,
          "&:hover": {
            borderColor: sage,
            backgroundColor: mix(sage, 10),
          },
        },
        contained: {
          borderRadius: 0,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          borderRadius: 0,
          backgroundColor: card,
        },
        outlined: {
          borderColor: rule,
          backgroundColor: paperDeep,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          border: `1px solid ${rule}`,
          backgroundColor: paperDeep,
          boxShadow: "none",
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          backgroundColor: paper,
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontFamily: fonts.mono,
          fontSize: "0.7rem",
          letterSpacing: "0.12em",
          textTransform: "uppercase" as const,
          color: muted,
          borderBottomColor: rule,
        },
        body: {
          borderBottomColor: rule,
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          "&.Mui-selected": {
            backgroundColor: mix(sage, 14),
            borderLeft: `3px solid ${sage}`,
            "&:hover": {
              backgroundColor: mix(sage, 20),
            },
          },
        },
      },
    },
    RaMenuItemLink: {
      styleOverrides: {
        root: {
          borderLeft: "3px solid transparent",
          borderRadius: 0,
          marginInline: 8,
          marginBlock: 2,
          color: muted,
          "&.RaMenuItemLink-active": {
            borderLeftColor: sage,
            backgroundColor: mix(sage, 14),
            color: ink,
            fontWeight: 600,
          },
          "& .RaMenuItemLink-icon": {
            color: "inherit",
          },
          ".RaMenu-closed &": {
            justifyContent: "center",
            marginInline: 6,
            paddingInline: 0,
            minHeight: 40,
            "& .MuiTypography-root, & .RaMenuItemLink-shortcut": {
              display: "none",
            },
            "& .RaMenuItemLink-icon": {
              minWidth: 0,
              marginRight: 0,
              justifyContent: "center",
              color: "inherit",
            },
            "& .RaMenuItemLink-icon svg": {
              fontSize: "1.35rem",
            },
          },
        },
      },
    },
    RaLayout: {
      styleOverrides: {
        root: {
          "& .RaLayout-content": {
            backgroundColor: paper,
            paddingTop: 8,
          },
          "& .RaLayout-appFrame": {
            backgroundColor: paper,
          },
        },
      },
    },
    RaDatagrid: {
      styleOverrides: {
        root: {
          backgroundColor: paperDeep,
          border: `1px solid ${rule}`,
          "& .RaDatagrid-headerCell": {
            backgroundColor: card,
          },
          "& .RaDatagrid-rowCell": {
            borderBottomColor: rule,
          },
        },
      },
    },
  } satisfies NonNullable<RaThemeOptions["components"]>;
}

function buildAdminTheme(
  base: RaThemeOptions,
  tokens: AdminThemeTokens,
): RaThemeOptions {
  return deepmerge(base, {
    palette: {
      mode: tokens.mode,
      primary: {
        main: tokens.ink,
        light: tokens.muted,
        dark: tokens.ink,
        contrastText: tokens.paper,
      },
      secondary: {
        main: tokens.accent,
        light: tokens.sage,
        dark: tokens.accent,
        contrastText: tokens.onAccent,
      },
      background: {
        default: tokens.paper,
        paper: tokens.card,
      },
      text: {
        primary: tokens.ink,
        secondary: tokens.muted,
      },
      divider: tokens.rule,
      success: { main: tokens.accent, contrastText: tokens.onAccent },
      error: { main: tokens.error },
      warning: { main: tokens.warning },
      info: { main: tokens.sage },
      action: {
        selected: rgba(tokens.accent, 0.12),
        hover: rgba(tokens.ink, tokens.mode === "light" ? 0.04 : 0.06),
      },
    },
    shape: { borderRadius: 0 },
    typography: spstTypography,
    components: shellOverrides(tokens),
    sidebar: { width: 248, closedWidth: 68 },
  }) as RaThemeOptions;
}

export const adminLightTheme = buildAdminTheme(bwLightTheme, adminLightTokens);
export const adminDarkTheme = buildAdminTheme(bwDarkTheme, adminDarkTokens);
export const adminChristmasLightTheme = buildAdminTheme(
  bwLightTheme,
  adminChristmasLightTokens,
);
export const adminChristmasDarkTheme = buildAdminTheme(
  bwDarkTheme,
  adminChristmasDarkTokens,
);

export function resolveAdminThemes(festive: boolean) {
  return festive
    ? { light: adminChristmasLightTheme, dark: adminChristmasDarkTheme }
    : { light: adminLightTheme, dark: adminDarkTheme };
}

/** @deprecated use adminLightTheme */
export const adminTheme = adminLightTheme;
