import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, Group, useHeader } from "@/components/form";
import { HeaderActions, SegmentedControl, Stepper } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ApiError, suggestMealWeek } from "@/lib/api.gen";
import { usePro } from "@/lib/billing";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import {
  chooseOption,
  chosenIdea,
  dayPlanTotals,
  FOOD_GROUPS,
  isMealSlot,
  MAX_CALORIES,
  MEAL_STYLES,
  mealFromIdea,
  MIN_CALORIES,
  prefsProblem,
  stylesOf,
  toggleFood,
  toggleStyle,
  toMealPlan,
  weekdayName,
  type MealPlanDay,
  type PlannedMeal,
} from "@/lib/meal-plan";
import { SLOT_LABEL } from "@/lib/meals";
import { deleteMeal, newId, saveMeal, setMealPlan, setMealPrefs, useStore } from "@/lib/store";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/workouts";

function problemFor(error: unknown): string {
  if (error instanceof BackendUnavailableError) return "Meal ideas aren't available in this preview.";
  if (error instanceof ApiError) {
    if (error.status === 401) return "Sign in again to get your meals.";
    if (error.status === 402) return "The app's AI allowance has run out, so no meals could be suggested.";
    if (error.status === 429) return "Too many requests right now. Try again in a minute.";
  }
  return "Your meals couldn't be suggested. Check your connection and try again.";
}

const slotLabel = (slot: string) => (isMealSlot(slot) ? SLOT_LABEL[slot] : "Meal");

function MealGroup({ meal, onChoose, onLog, onRecipe }: { meal: PlannedMeal; onChoose: (index: number) => void; onLog: () => void; onRecipe: (index: number) => void }) {
  const c = useThemeColors();
  const label = slotLabel(meal.slot);
  const picked = chosenIdea(meal);
  return (
    <Group title={label}>
      {meal.options.map((o, i) => {
        const selected = o === picked;
        return (
          <Pressable
            key={`${i}-${o.name}`}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={`${label}: ${o.name}, ${formatNumber(o.calories, 0)} calories, ${formatNumber(o.protein, 0)} grams protein`}
            onPress={() => {
              tick();
              onChoose(i);
            }}
            className="min-h-[64px] flex-row items-center gap-item px-inset py-item active:bg-secondary"
          >
            {selected ? (
              <SymbolView {...symbolProps("checkmark.circle.fill")} size={24} tintColor={c.primary} />
            ) : (
              <View className="h-[24px] w-[24px] items-center justify-center">
                <View className="h-[20px] w-[20px] rounded-full border-2 border-border" />
              </View>
            )}
            <View className="flex-1">
              <Text className="text-[17px] font-semibold" style={{ lineHeight: 22 }}>
                {o.name}
              </Text>
              {o.portion ? (
                <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                  {o.portion}
                </Text>
              ) : null}
              <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20, fontVariant: ["tabular-nums"] }}>
                {`${formatNumber(o.calories, 0)} cal · ${formatNumber(o.protein, 0)} g protein`}
              </Text>
            </View>
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Recipe for this ${label.toLowerCase()}`}
        onPress={() => onRecipe(Math.max(0, picked ? meal.options.indexOf(picked) : 0))}
        className="min-h-[48px] flex-row items-center gap-item px-inset active:bg-secondary"
      >
        <Text className="flex-1 text-[17px] text-primary">Recipe and steps</Text>
        <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Log this ${label.toLowerCase()} today`}
        onPress={onLog}
        className="min-h-[48px] justify-center px-inset active:bg-secondary"
      >
        <Text className="text-[17px] text-primary">{`Log this ${label.toLowerCase()} today`}</Text>
      </Pressable>
    </Group>
  );
}

export default function MealPlanScreen() {
  const store = useStore();
  const { session, loading } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const header = useHeader();
  const toast = useToast();
  const c = useThemeColors();
  const { locked } = usePro();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [dayName, setDayName] = useState(() => weekdayName(new Date()));

  const prefs = store.mealPrefs;
  const styles = stylesOf(prefs);
  const plan = store.mealPlan;
  const day: MealPlanDay | undefined = plan?.days.find((d) => d.day === dayName) ?? plan?.days[0];
  const totals = day ? dayPlanTotals(day) : undefined;

  const run = async () => {
    const invalid = prefsProblem(prefs);
    if (invalid) {
      setProblem(invalid);
      return;
    }
    // AI meal weeks are part of Cairn Pro; a week already on the phone stays readable.
    if (locked) {
      router.push("/pro");
      return;
    }
    if (!session) {
      router.push("/sign-in");
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      const week = await suggestMealWeek({ foods: prefs.foods, calories: prefs.calories, avoid: prefs.avoid.trim(), styles });
      const previous = store.mealPlan;
      setMealPlan(toMealPlan(week, prefs.calories, new Date().toISOString(), styles));
      success();
      // A new week replaces the old one and the options picked in it, so it can be brought back.
      if (previous) toast.show({ message: "New meal week ready", action: { label: "Undo", onPress: () => setMealPlan(previous) } });
    } catch (error) {
      setProblem(problemFor(error));
    } finally {
      setBusy(false);
    }
  };

  const log = (meal: PlannedMeal) => {
    const idea = chosenIdea(meal);
    if (!idea) return;
    const entry = mealFromIdea(idea, meal.slot, new Date(), newId());
    saveMeal(entry);
    toast.show({ message: `${slotLabel(meal.slot)} logged for today`, action: { label: "Undo", onPress: () => deleteMeal(entry.id) } });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: "Meal ideas" }} />
      <HeaderActions actions={[{ icon: "person.circle", label: "Account", onPress: () => router.push("/account") }]} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}
      >
        {busy ? (
          <View accessibilityLabel="Writing your meals" accessible className="gap-stack">
            <Text className="ml-inset text-[15px] text-muted-foreground">Writing a week of meals. This can take a minute or two.</Text>
            <View className="gap-item rounded-card bg-card p-inset">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <View key={i} className="flex-row items-center gap-item">
                  <View className="h-[24px] w-[24px] rounded-full bg-muted" />
                  <View className="flex-1 gap-stack">
                    <View className="h-[14px] w-1/2 rounded-full bg-muted" />
                    <View className="h-[12px] w-4/5 rounded-full bg-muted" />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : plan && day && totals ? (
          <View className="gap-group">
            <View className="gap-item">
              <View className="px-inset">
                <Text className="text-[22px] font-bold">Your meal week</Text>
                <Text className="mt-inline text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                  {plan.overview}
                </Text>
              </View>
              <SegmentedControl options={plan.days.map((d) => ({ label: d.day.slice(0, 3), value: d.day }))} value={day.day} onChange={setDayName} />
              <View accessible accessibilityLabel={`${day.day}: ${formatNumber(totals.calories, 0)} calories, ${formatNumber(totals.protein, 0)} grams protein with your picks`} className="px-inset">
                <View className="flex-row items-baseline gap-stack">
                  <Text className="font-black text-foreground" style={{ fontSize: 56, lineHeight: 66, letterSpacing: -2, fontVariant: ["tabular-nums"] }}>
                    {formatNumber(totals.calories, 0)}
                  </Text>
                  <Text className="text-[22px] font-semibold">cal</Text>
                </View>
                <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {`${day.day} with your picks · ${formatNumber(totals.protein, 0)} g protein · ${formatNumber(totals.carbs, 0)} g carbs · ${formatNumber(totals.fat, 0)} g fat`}
                </Text>
              </View>
            </View>
            {day.meals.map((meal) => (
              <MealGroup
                key={`${day.day}-${meal.slot}`}
                meal={meal}
                onChoose={(i) => setMealPlan(chooseOption(plan, day.day, meal.slot, i))}
                onLog={() => log(meal)}
                onRecipe={(i) => router.push({ pathname: "/meal-recipe", params: { day: day.day, slot: meal.slot, option: String(i) } })}
              />
            ))}
            <Text className="ml-inset text-[13px] text-muted-foreground">
              Tap an option to pick it. The figures are estimates from an AI model, not dietary or medical advice.
            </Text>
          </View>
        ) : null}

        <Group title="What are you looking for?" footer="Tick any that apply. With nothing ticked, the week is high protein.">
          {MEAL_STYLES.map((s) => {
            const on = styles.includes(s.value);
            return (
              <Pressable
                key={s.value}
                accessibilityRole="checkbox"
                aria-checked={on}
                accessibilityLabel={`${s.label}. ${s.hint}`}
                onPress={() => {
                  tick();
                  setMealPrefs({ ...prefs, styles: toggleStyle(styles, s.value) });
                }}
                className="min-h-[60px] flex-row items-center gap-item px-inset py-stack active:bg-secondary"
              >
                {on ? (
                  <SymbolView {...symbolProps("checkmark.circle.fill")} size={24} tintColor={c.primary} />
                ) : (
                  <View className="h-[24px] w-[24px] items-center justify-center">
                    <View className="h-[20px] w-[20px] rounded-full border-2 border-border" />
                  </View>
                )}
                <View className="flex-1">
                  <Text className="text-[17px] font-semibold" style={{ lineHeight: 22 }}>
                    {s.label}
                  </Text>
                  <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                    {s.hint}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </Group>

        <View className="gap-item">
          <View className="px-inset">
            <Text className="text-[22px] font-bold">Foods you like</Text>
            <Text className="mt-inline text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
              {`${prefs.foods.length} picked. The week is built from these.`}
            </Text>
          </View>
          {FOOD_GROUPS.map((group) => (
            <View key={group.title} className="gap-stack">
              <Text className="ml-inset text-[13px] text-muted-foreground">{group.title}</Text>
              <View className="flex-row flex-wrap gap-stack">
                {group.foods.map((food) => {
                  const on = prefs.foods.includes(food);
                  return (
                    <Pressable
                      key={food}
                      accessibilityRole="checkbox"
                      aria-checked={on}
                      accessibilityLabel={food}
                      onPress={() => {
                        tick();
                        setProblem("");
                        setMealPrefs({ ...prefs, foods: toggleFood(prefs.foods, food) });
                      }}
                      className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-4 active:opacity-60", on ? "bg-primary" : "bg-card")}
                    >
                      <Text className={cn("text-[15px] font-semibold", on ? "text-primary-foreground" : "text-foreground")}>{food}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>

        <Group footer="Cairn sends the foods you picked, what you ticked above, this calorie target and what to leave out to an AI model to write the week. Your logged meals are not sent.">
          <View className="min-h-[52px] justify-center px-inset py-stack">
            <Stepper
              label="Daily calories"
              value={prefs.calories}
              min={MIN_CALORIES}
              max={MAX_CALORIES}
              step={100}
              onChange={(calories) => setMealPrefs({ ...prefs, calories })}
              format={(v) => `${formatNumber(v, 0)} cal`}
            />
          </View>
          <Field label="Leave out" value={prefs.avoid} onChangeText={(avoid) => setMealPrefs({ ...prefs, avoid })} placeholder="Peanuts, shellfish" maxLength={200} />
        </Group>
      </ScrollView>
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable} className="gap-stack">
          {problem ? <Text className="text-center text-[15px] text-destructive">{problem}</Text> : null}
          {!problem && locked ? (
            <Text className="text-center text-[13px] text-muted-foreground">Meal weeks are part of Cairn Pro. Logging meals stays free.</Text>
          ) : !problem && !loading && !session ? (
            <Text className="text-center text-[13px] text-muted-foreground">You'll sign in first. Logging meals never needs an account.</Text>
          ) : null}
          <Button tone="ideas" className="min-h-[56px] rounded-card" disabled={busy || loading} style={{ opacity: busy ? 0.5 : 1 }} onPress={run}>
            {busy ? "Writing your meals…" : plan ? "Suggest a new week" : "Suggest my meals"}
          </Button>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
