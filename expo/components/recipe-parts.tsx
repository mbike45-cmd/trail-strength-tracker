import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { Group } from "@/components/form";
import { Text } from "@/components/ui/Text";
import { formatMinutes, type RecipeBase } from "@/lib/recipes";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { formatNumber } from "@/lib/workouts";

/** The dish: its name at full size, what it is like, and the figures for one serving. */
export function RecipeHead({ recipe, eyebrow }: { recipe: RecipeBase; eyebrow?: string }) {
  const time = formatMinutes(recipe.minutes);
  return (
    <View className="gap-inline px-inset">
      {eyebrow ? <Text className="text-[13px] text-muted-foreground">{eyebrow}</Text> : null}
      <Text accessibilityRole="header" className="text-[28px] font-bold" style={{ lineHeight: 34, letterSpacing: -0.4 }}>
        {recipe.name}
      </Text>
      {recipe.summary ? (
        <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
          {recipe.summary}
        </Text>
      ) : null}
      <Text className="mt-stack text-[15px]" style={{ lineHeight: 20, fontVariant: ["tabular-nums"] }}>
        {`${formatNumber(recipe.calories, 0)} cal a serving · ${formatNumber(recipe.protein, 0)} g protein · ${formatNumber(recipe.carbs, 0)} g carbs · ${formatNumber(recipe.fat, 0)} g fat`}
      </Text>
      {time ? <Text className="text-[15px] text-muted-foreground">{`About ${time}`}</Text> : null}
    </View>
  );
}

export function IngredientList({ recipe, approved }: { recipe: RecipeBase; approved?: boolean }) {
  const title = `Ingredients, for ${recipe.servings} ${recipe.servings === 1 ? "serving" : "servings"}`;
  return (
    <Group title={approved ? `${title} · approved` : title}>
      {recipe.ingredients.map((line, i) => (
        <View key={i} className="min-h-[44px] justify-center px-inset py-stack">
          <Text className="text-[17px]" style={{ lineHeight: 22 }}>
            {line}
          </Text>
        </View>
      ))}
    </Group>
  );
}

/** One cooking step with its number; `approved` adds the tick the cook gave it. */
export function StepRow({ index, text, approved }: { index: number; text: string; approved?: boolean }) {
  const c = useThemeColors();
  return (
    <View accessible accessibilityLabel={`Step ${index + 1}${approved ? ", approved" : ""}. ${text}`} className="flex-row gap-item px-inset py-item">
      <Text className="w-[24px] text-[17px] font-bold text-primary" style={{ lineHeight: 22, fontVariant: ["tabular-nums"] }}>
        {index + 1}
      </Text>
      <Text className="flex-1 text-[17px]" style={{ lineHeight: 22 }}>
        {text}
      </Text>
      {approved ? <SymbolView {...symbolProps("checkmark.circle.fill")} size={20} tintColor={c.primary} /> : null}
    </View>
  );
}

/** Rows of muted blocks in the shape of the text that is being written. */
export function WritingPlaceholder({ label, rows = 6 }: { label: string; rows?: number }) {
  return (
    <View accessible accessibilityLabel={label} className="gap-stack">
      <Text className="ml-inset text-[15px] text-muted-foreground">{label}</Text>
      <View className="gap-item rounded-card bg-card p-inset">
        {Array.from({ length: rows }, (_, i) => (
          <View key={i} className="h-[14px] rounded-full bg-muted" style={{ width: i % 2 ? "55%" : "80%" }} />
        ))}
      </View>
    </View>
  );
}

export const AI_RECIPE_NOTE =
  "Written by an AI model, with estimated figures. Check the labels if you have an allergy, and make sure meat, fish and eggs are cooked through.";
