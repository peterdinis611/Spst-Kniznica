import { describe, expect, it } from "vitest";
import { alpha, createTheme } from "@mui/material/styles";
import {
  adminChristmasDarkTheme,
  adminChristmasLightTheme,
  adminDarkTheme,
  adminLightTheme,
} from "@/lib/admin/theme";

const themes = [
  adminLightTheme,
  adminDarkTheme,
  adminChristmasLightTheme,
  adminChristmasDarkTheme,
];

describe("admin MUI themes", () => {
  it("keeps palette colors parseable by alpha()", () => {
    for (const options of themes) {
      const theme = createTheme(options);
      const serialized = JSON.stringify(theme.palette);

      expect(serialized).not.toMatch(/var\(--/);
      expect(() => alpha(theme.palette.primary.main, 0.5)).not.toThrow();
      expect(() => alpha(theme.palette.text.primary, 0.12)).not.toThrow();
      expect(() => alpha(theme.palette.divider, 1)).not.toThrow();
      expect(() => alpha(theme.palette.secondary.main, 0.16)).not.toThrow();
      expect(() => alpha(theme.palette.action.selected, 0.16)).not.toThrow();
      expect(() => alpha(theme.palette.action.hover, 0.08)).not.toThrow();
    }
  });
});
