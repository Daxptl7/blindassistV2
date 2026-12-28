import React, { createContext, useContext, useMemo } from "react";
import { StyleSheet } from "react-native";
import { AppThemeMode } from "../types/api";

export interface ThemePalette {
  mode: AppThemeMode;
  background: string;
  gradientColors: readonly [string, string, string];
  surface: string;
  surfaceStrong: string;
  surfaceAlt: string;
  surfaceBanner: string;
  glassTint: string;
  glassTintBanner: string;
  inputBg: string;
  border: string;
  borderBright: string;
  borderMuted: string;
  shadowColor: string;
  text: string;
  textMuted: string;
  accent: string;
  accentBg: string;
  accentSoft: string;
  accentText: string;
  accentBorder: string;
  success: string;
  successBg: string;
  successText: string;
  danger: string;
  dangerBg: string;
  dangerText: string;
  warning: string;
  warningBg: string;
  disabledBg: string;
  disabledText: string;
}

export const LIGHT_COLORS: ThemePalette = {
  mode: "light",
  background: "#EEF1F5",
  gradientColors: ["#F6F7FB", "#E5EAF3", "#F5EEF2"],
  surface: "rgba(255, 255, 255, 0.42)",
  surfaceStrong: "rgba(255, 255, 255, 0.58)",
  surfaceAlt: "rgba(148, 163, 184, 0.14)",
  surfaceBanner: "rgba(255, 255, 255, 0.48)",
  glassTint: "rgba(255, 255, 255, 0.24)",
  glassTintBanner: "rgba(255, 255, 255, 0.32)",
  inputBg: "rgba(255, 255, 255, 0.48)",
  border: "rgba(255, 255, 255, 0.58)",
  borderBright: "rgba(255, 255, 255, 0.72)",
  borderMuted: "rgba(15, 23, 42, 0.12)",
  shadowColor: "#1E293B",
  text: "#0F172A",
  textMuted: "#3E4C63",
  accent: "#EA6A11",
  accentBg: "rgba(234, 106, 17, 0.18)",
  accentSoft: "rgba(234, 106, 17, 0.10)",
  accentText: "#FFFFFF",
  accentBorder: "#F48A3B",
  success: "#15803D",
  successBg: "rgba(22, 163, 74, 0.18)",
  successText: "#14532D",
  danger: "#DC2626",
  dangerBg: "rgba(220, 38, 38, 0.16)",
  dangerText: "#7F1D1D",
  warning: "#B45309",
  warningBg: "rgba(217, 119, 6, 0.18)",
  disabledBg: "rgba(148, 163, 184, 0.16)",
  disabledText: "#64748B",
};

export const DARK_COLORS: ThemePalette = {
  mode: "dark",
  background: "#101114",
  gradientColors: ["#101319", "#1B2230", "#201B25"],
  surface: "rgba(255, 255, 255, 0.10)",
  surfaceStrong: "rgba(255, 255, 255, 0.16)",
  surfaceAlt: "rgba(255, 255, 255, 0.08)",
  surfaceBanner: "rgba(255, 255, 255, 0.12)",
  glassTint: "rgba(255, 255, 255, 0.10)",
  glassTintBanner: "rgba(255, 255, 255, 0.15)",
  inputBg: "rgba(255, 255, 255, 0.08)",
  border: "rgba(255, 255, 255, 0.16)",
  borderBright: "rgba(255, 255, 255, 0.24)",
  borderMuted: "rgba(255, 255, 255, 0.12)",
  shadowColor: "#000000",
  text: "#F8FAFC",
  textMuted: "#B0BED4",
  accent: "#F97316",
  accentBg: "rgba(249, 115, 22, 0.22)",
  accentSoft: "rgba(249, 115, 22, 0.12)",
  accentText: "#FFFFFF",
  accentBorder: "#FB923C",
  success: "#34D399",
  successBg: "rgba(52, 211, 153, 0.18)",
  successText: "#D1FAE5",
  danger: "#FB7185",
  dangerBg: "rgba(251, 113, 133, 0.20)",
  dangerText: "#FFE4E6",
  warning: "#FBBF24",
  warningBg: "rgba(251, 191, 36, 0.18)",
  disabledBg: "rgba(255, 255, 255, 0.04)",
  disabledText: "#64748B",
};

export const COLORS = LIGHT_COLORS;

export function createSharedStyles(colors: ThemePalette) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: "transparent",
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 112,
      gap: 14,
    },
    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 26,
      padding: 18,
      gap: 12,
    },
    heading: {
      color: colors.text,
      fontSize: 24,
      fontWeight: "800",
      letterSpacing: -0.4,
    },
    subheading: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "700",
      letterSpacing: -0.2,
    },
    kicker: {
      color: colors.textMuted,
      fontSize: 12.5,
      fontWeight: "600",
      letterSpacing: 0.2,
    },
    bodyText: {
      color: colors.text,
      fontSize: 15,
      lineHeight: 22,
    },
    mutedText: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 19,
    },
    label: {
      color: colors.text,
      fontSize: 13.5,
      fontWeight: "700",
      letterSpacing: 0.1,
    },
    input: {
      minHeight: 50,
      backgroundColor: colors.inputBg,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      color: colors.text,
      fontSize: 15.5,
      paddingHorizontal: 15,
      paddingVertical: 12,
    },
    row: {
      flexDirection: "row",
      gap: 10,
      alignItems: "center",
    },
  });
}

export const sharedStyles = createSharedStyles(LIGHT_COLORS);

interface ThemeContextValue {
  themeMode: AppThemeMode;
  colors: ThemePalette;
  styles: ReturnType<typeof createSharedStyles>;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeMode: "light",
  colors: LIGHT_COLORS,
  styles: sharedStyles,
});

export function ThemeProvider({
  themeMode,
  children,
}: {
  themeMode: AppThemeMode;
  children: React.ReactNode;
}) {
  const value = useMemo<ThemeContextValue>(() => {
    const colors = themeMode === "dark" ? DARK_COLORS : LIGHT_COLORS;
    return {
      themeMode,
      colors,
      styles: createSharedStyles(colors),
    };
  }, [themeMode]);

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
