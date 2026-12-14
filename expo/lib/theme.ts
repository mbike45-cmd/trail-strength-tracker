import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Cairn: the week read like a survey map — sienna contour ink on a neutral sheet; things settle, they don't bounce.
// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#f5f5f4",
    foreground: "#1f1a17",
    card: "#ffffff",
    cardForeground: "#1f1a17",
    primary: "#9a4a1f",
    primaryForeground: "#ffffff",
    secondary: "#e6e5e4",
    secondaryForeground: "#1f1a17",
    muted: "#e6e5e4",
    mutedForeground: "#635a54",
    destructive: "#be241a",
    destructiveForeground: "#ffffff",
    border: "#dddbd9",
    input: "#ecebea",
  },
  dark: {
    background: "#141110",
    foreground: "#f4efec",
    card: "#1f1b19",
    cardForeground: "#f4efec",
    primary: "#e9a273",
    primaryForeground: "#2a1508",
    secondary: "#2b2623",
    secondaryForeground: "#f4efec",
    muted: "#2b2623",
    mutedForeground: "#aca29b",
    destructive: "#ff6b5e",
    destructiveForeground: "#1a0503",
    border: "#3a3430",
    input: "#2b2623",
  },
} as const;

// The woodland photo behind the week card is dark in both schemes, so what sits on it does not change with the scheme.
export const scenery = {
  ink: "#ffffff",
  inkSoft: "rgba(255,255,255,0.85)",
  sun: "#ffd166",
  restDay: "rgba(255,255,255,0.4)",
  scrim: ["rgba(6,22,12,0.35)", "rgba(6,22,12,0.55)", "rgba(6,22,12,0.88)"],
} as const;

// One lively color per kind of workout, read with white icons in both schemes.
export const activityColors = {
  hike: "#2e8b4f",
  weights: "#dc6426",
  treadmill: "#2779c9",
  stairs: "#8553c4",
  meal: "#cf4a6f",
  ink: "#ffffff",
} as const;

// One color per area of the app, so an action shows where it belongs: `fill` and `ink` are a solid button and
// its label (the same in light and dark); `soft` and `text` are a tinted surface and the accent text on it.
export const tones = {
  workout: { fill: "#237a43", ink: "#ffffff", light: { soft: "#c5e6d0", text: "#1b6436" }, dark: { soft: "#1b3324", text: "#7fd69c" } },
  progress: { fill: "#2269b3", ink: "#ffffff", light: { soft: "#c6dcf5", text: "#1b5796" }, dark: { soft: "#1a2c40", text: "#8fc0f5" } },
  meal: { fill: "#c23d63", ink: "#ffffff", light: { soft: "#f7c9d6", text: "#a52b50" }, dark: { soft: "#3d1c27", text: "#f59ab4" } },
  ideas: { fill: "#f0b429", ink: "#3b2a00", light: { soft: "#f9e09a", text: "#7a5200" }, dark: { soft: "#3a2e10", text: "#f5cd6b" } },
  plan: { fill: "#7646b8", ink: "#ffffff", light: { soft: "#e0d1f5", text: "#643aa0" }, dark: { soft: "#2c2140", text: "#c3a4f0" } },
} as const;

export type Tone = keyof typeof tones;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/** The colors of one area of the app for the current scheme. */
export function useTone(tone: Tone) {
  const t = tones[tone];
  return { fill: t.fill, ink: t.ink, ...t[useAppColorScheme()] };
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};

/** Dimming behind a pop-up; the same in light and dark. */
export const backdrop = "rgba(0,0,0,0.4)";
