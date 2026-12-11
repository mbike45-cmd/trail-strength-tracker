import { SymbolView } from "expo-symbols";
import { Children, type ReactNode, useState } from "react";
import { Platform, Pressable, TextInput, type TextInputProps, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { symbolProps } from "@/lib/symbols";
import { activityColors, useThemeColors } from "@/lib/theme";
import type { MealSlot } from "@/lib/meals";
import type { WorkoutType } from "@/lib/workouts";

/** Header options every screen with a bar shares; the web bar takes the ground color. */
export function useHeader() {
  const c = useThemeColors();
  return {
    headerShown: true,
    headerShadowVisible: false,
    headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
  } as const;
}

/** One surface of touching rows, separated by hairlines from the text edge. */
export function Group({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const rows = Children.toArray(children);
  return (
    <View>
      {title ? <Text className="mb-stack ml-inset text-[13px] text-muted-foreground">{title}</Text> : null}
      <View className="overflow-hidden rounded-card bg-card">
        {rows.map((row, i) => (
          <View key={i}>
            {i ? <View className="ml-inset h-hairline bg-border" /> : null}
            {row}
          </View>
        ))}
      </View>
      {footer ? <Text className="ml-inset mt-stack text-[13px] text-muted-foreground">{footer}</Text> : null}
    </View>
  );
}

type FieldProps = Omit<TextInputProps, "className"> & { label: string; unit?: string };

/** A labelled row whose value is typed at the trailing edge, with its unit beside it. */
export function Field({ label, unit, ...input }: FieldProps) {
  const c = useThemeColors();
  return (
    <View className="min-h-[52px] flex-row items-center gap-item px-inset">
      <Text className="text-[17px]">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.mutedForeground}
        className="min-h-[44px] flex-1 py-2 text-right text-[17px] text-foreground"
        {...input}
      />
      {unit ? <Text className="text-[15px] text-muted-foreground">{unit}</Text> : null}
    </View>
  );
}

/** A password row with an eye button that shows or hides what was typed. */
export function PasswordField({ label, ...input }: Omit<FieldProps, "unit" | "secureTextEntry">) {
  const c = useThemeColors();
  const [shown, setShown] = useState(false);
  return (
    <View className="min-h-[52px] flex-row items-center gap-stack pl-inset">
      <Text className="text-[17px]">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.mutedForeground}
        className="min-h-[44px] flex-1 py-2 text-right text-[17px] text-foreground"
        autoCapitalize="none"
        autoCorrect={false}
        {...input}
        secureTextEntry={!shown}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        onPress={() => setShown(!shown)}
        className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps(shown ? "eye.slash" : "eye")} size={22} tintColor={c.mutedForeground} />
      </Pressable>
    </View>
  );
}

/** A read-only row: what was done, or what the app worked out. */
export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-[52px] flex-row items-center gap-item px-inset py-stack">
      <Text className="text-[17px]">{label}</Text>
      <Text className="flex-1 text-right text-[17px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
    </View>
  );
}

const icons = {
  hike: symbolProps("figure.hiking"),
  weights: symbolProps("dumbbell"),
  treadmill: symbolProps("figure.run"),
  stairs: symbolProps("figure.stairs", { android: "stairs" }),
} as const;

const mealIcons = {
  breakfast: symbolProps("cup.and.saucer"),
  lunch: symbolProps("takeoutbag.and.cup.and.straw"),
  dinner: symbolProps("fork.knife"),
  snack: symbolProps("leaf"),
} as const;

export function MealIcon({ slot }: { slot: MealSlot }) {
  return (
    <View className="h-[40px] w-[40px] items-center justify-center rounded-full" style={{ backgroundColor: activityColors.meal }}>
      <SymbolView {...mealIcons[slot]} size={22} tintColor={activityColors.ink} />
    </View>
  );
}

export function WorkoutIcon({ type }: { type: WorkoutType }) {
  return (
    <View className="h-[40px] w-[40px] items-center justify-center rounded-full" style={{ backgroundColor: activityColors[type] }}>
      <SymbolView {...icons[type]} size={22} tintColor={activityColors.ink} />
    </View>
  );
}
