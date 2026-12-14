import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ApiError, suggestMealRecipe } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { ideaAt, isMealSlot, mealFromIdea, toRecipe, withRecipe } from "@/lib/meal-plan";
import { SLOT_LABEL } from "@/lib/meals";
import { deleteMeal, getState, newId, saveMeal, setMealPlan, useStore } from "@/lib/store";
import { useSession } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";
import { formatNumber } from "@/lib/workouts";

function problemFor(error: unknown): string {
  if (error instanceof BackendUnavailableError) return "Recipes aren't available in this preview.";
  if (error instanceof ApiError) {
    if (error.status === 401) return "Sign in again to get this recipe.";
    if (error.status === 402) return "The app's AI allowance has run out, so the recipe couldn't be written.";
    if (error.status === 429) return "Too many requests right now. Try again in a minute.";
  }
  return "The recipe couldn't be written. Check your connection and try again.";
}

export default function MealRecipeScreen() {
  const { day = "", slot = "", option = "0" } = useLocalSearchParams<{ day?: string; slot?: string; option?: string }>();
  const index = Number.parseInt(option, 10) || 0;
  const { mealPlan, mealPrefs } = useStore();
  const { session, loading } = useSession();
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const asked = useRef(false);

  const idea = ideaAt(mealPlan, day, slot, index);
  const recipe = idea?.recipe;
  const label = isMealSlot(slot) ? SLOT_LABEL[slot] : "Meal";
  const avoid = mealPrefs.avoid.trim();
  const signedIn = Boolean(session);

  const write = useCallback(async () => {
    if (!idea) return;
    setBusy(true);
    setProblem("");
    try {
      const raw = await suggestMealRecipe({ name: idea.name.slice(0, 120), portion: idea.portion.slice(0, 200), calories: idea.calories, protein: idea.protein, avoid });
      const clean = toRecipe(raw);
      // The week may have been replaced while the recipe was being written; keep it only where the same meal still is.
      const now = getState().mealPlan;
      if (!clean) setProblem("The recipe couldn't be written. Try again.");
      else if (now && ideaAt(now, day, slot, index)?.name === idea.name) {
        setMealPlan(withRecipe(now, day, slot, index, clean));
        success();
      }
    } catch (error) {
      setProblem(problemFor(error));
    } finally {
      setBusy(false);
    }
  }, [idea, avoid, day, slot, index]);

  // Opening the screen is the request: the recipe is written once, then read from the phone.
  useEffect(() => {
    if (asked.current || loading || !signedIn || !idea || recipe) return;
    asked.current = true;
    void write();
  }, [loading, signedIn, idea, recipe, write]);

  if (!idea) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-margin">
        <Stack.Screen options={{ ...header, title: "Recipe" }} />
        <Text className="text-center text-[15px] text-muted-foreground">This meal is no longer in your week.</Text>
      </View>
    );
  }

  const log = () => {
    const entry = mealFromIdea(idea, slot, new Date(), newId());
    saveMeal(entry);
    toast.show({ message: `${label} logged for today`, action: { label: "Undo", onPress: () => deleteMeal(entry.id) } });
  };

  const facts = [`${formatNumber(idea.calories, 0)} cal`, `${formatNumber(idea.protein, 0)} g protein`];
  if (recipe?.minutes) facts.push(`${recipe.minutes} min`);

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Recipe" }} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}>
        <View className="gap-inline px-inset">
          <Text className="text-[13px] text-muted-foreground">{`${label} · ${day}`}</Text>
          <Text accessibilityRole="header" className="text-[28px] font-bold" style={{ lineHeight: 34, letterSpacing: -0.4 }}>
            {idea.name}
          </Text>
          <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20, fontVariant: ["tabular-nums"] }}>
            {facts.join(" · ")}
          </Text>
        </View>

        {recipe ? (
          <>
            <Group title="Ingredients, for one serving">
              {recipe.ingredients.map((line, i) => (
                <View key={i} className="min-h-[44px] justify-center px-inset py-stack">
                  <Text className="text-[17px]" style={{ lineHeight: 22 }}>
                    {line}
                  </Text>
                </View>
              ))}
            </Group>
            <Group title="Preparation" footer="Written by an AI model, with estimated figures. Make sure meat, fish and eggs are cooked through.">
              {recipe.steps.map((step, i) => (
                <View key={i} accessible accessibilityLabel={`Step ${i + 1}. ${step}`} className="flex-row gap-item px-inset py-item">
                  <Text className="w-[24px] text-[17px] font-bold text-primary" style={{ lineHeight: 22, fontVariant: ["tabular-nums"] }}>
                    {i + 1}
                  </Text>
                  <Text className="flex-1 text-[17px]" style={{ lineHeight: 22 }}>
                    {step}
                  </Text>
                </View>
              ))}
            </Group>
          </>
        ) : busy || loading ? (
          <View accessible accessibilityLabel="Writing the recipe" className="gap-stack">
            <Text className="ml-inset text-[15px] text-muted-foreground">Writing the recipe. This takes a few seconds.</Text>
            <View className="gap-item rounded-card bg-card p-inset">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <View key={i} className="h-[14px] rounded-full bg-muted" style={{ width: i % 2 ? "55%" : "80%" }} />
              ))}
            </View>
          </View>
        ) : (
          <View className="gap-item px-inset">
            {idea.portion ? (
              <Text className="text-[17px]" style={{ lineHeight: 22 }}>
                {idea.portion}
              </Text>
            ) : null}
            <Text className={problem ? "text-[15px] text-destructive" : "text-[15px] text-muted-foreground"} style={{ lineHeight: 20 }}>
              {problem || "Sign in to get the ingredients and preparation steps for this meal."}
            </Text>
            <Button tone="ideas" variant="tinted" className="min-h-[48px] self-start rounded-card" onPress={signedIn ? write : () => router.push("/sign-in")}>
              {signedIn ? "Try again" : "Sign in"}
            </Button>
          </View>
        )}
      </ScrollView>
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable}>
          <Button tone="ideas" className="min-h-[56px] rounded-card" onPress={log}>{`Log this ${label.toLowerCase()} today`}</Button>
        </View>
      </View>
    </View>
  );
}
