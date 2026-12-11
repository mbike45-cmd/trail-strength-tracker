import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { Field, Group, useHeader } from "@/components/form";
import { DateField, SegmentedControl, Toggle } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { findSavedFood, portion, SLOT_LABEL, slotForHour, SLOTS, type Food, type Meal, type MealSlot, type Nutrition } from "@/lib/meals";
import { deleteMeal, newId, saveFood, saveMeal, useStore } from "@/lib/store";
import { space } from "@/lib/theme";
import { formatNumber, parseNumber } from "@/lib/workouts";

type Draft = { slot: MealSlot; date: Date; name: string; amount: string; calories: string; protein: string; carbs: string; fat: string };

// A stored number as the text of its field: empty when nothing was entered.
const text = (n: number, digits = 1) => (n ? formatNumber(n, digits).replace(/,/g, "") : "");
const fields = (n: Nutrition) => ({ calories: text(n.calories, 0), protein: text(n.protein), carbs: text(n.carbs), fat: text(n.fat) });

function readFood(raw: string | undefined): Food | undefined {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as Food;
  } catch {
    return undefined;
  }
}

export default function MealScreen() {
  const { id, food, barcode } = useLocalSearchParams<{ id?: string; food?: string; barcode?: string }>();
  const { loaded, meals } = useStore();
  const header = useHeader();
  const existing = id ? meals.find((m) => m.id === id) : undefined;
  return (
    <>
      <Stack.Screen options={{ ...header, title: id ? "Edit meal" : "Log meal" }} />
      {loaded ? <MealForm existing={existing} food={readFood(food)} barcode={barcode} /> : <View className="flex-1 bg-background" />}
    </>
  );
}

function MealForm({ existing, food, barcode }: { existing: Meal | undefined; food: Food | undefined; barcode: string | undefined }) {
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState<Draft>(() => {
    const startAmount = food?.basis === "100g" ? 100 : 1;
    return {
      slot: existing?.slot ?? slotForHour(new Date().getHours()),
      date: existing ? new Date(existing.date) : new Date(),
      name: existing?.name ?? food?.name ?? "",
      amount: food ? String(startAmount) : "",
      ...fields(existing ?? (food ? portion(food, startAmount) : { calories: 0, protein: 0, carbs: 0, fat: 0 })),
    };
  });
  const { myFoods } = useStore();
  // Offered when a meal is typed in by hand, so it can be logged again without retyping.
  const [keep, setKeep] = useState(false);
  const canKeep = !existing && !food;
  const [problem, setProblem] = useState("");
  const set = (patch: Partial<Draft>) => {
    setD((prev) => ({ ...prev, ...patch }));
    setProblem("");
  };
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/meals");
  };

  const save = () => {
    const name = d.name.trim();
    if (!name) {
      setProblem("Name what you ate.");
      return;
    }
    const meal: Meal = {
      id: existing?.id ?? newId(),
      date: d.date.toISOString(),
      slot: d.slot,
      name,
      brand: existing?.brand ?? (food?.brand || undefined),
      barcode: existing?.barcode ?? food?.barcode ?? barcode,
      calories: Math.round(parseNumber(d.calories)),
      protein: parseNumber(d.protein),
      carbs: parseNumber(d.carbs),
      fat: parseNumber(d.fat),
    };
    saveMeal(meal);
    const kept = canKeep && keep && !(meal.barcode && findSavedFood(myFoods, meal.barcode));
    if (kept) {
      const { calories, protein, carbs, fat } = meal;
      saveFood({ id: newId(), name, barcode: meal.barcode, serving: "", per: { calories, protein, carbs, fat } });
    }
    success();
    toast.show({ message: existing ? "Changes saved" : kept ? `${SLOT_LABEL[meal.slot]} logged and saved to your foods` : `${SLOT_LABEL[meal.slot]} logged`, symbol: "checkmark.circle.fill" });
    leave();
  };

  const remove = () => {
    if (!existing) return;
    deleteMeal(existing.id);
    toast.show({ message: "Meal deleted", action: { label: "Undo", onPress: () => saveMeal(existing) } });
    leave();
  };

  const number = { keyboardType: "decimal-pad", placeholder: "0" } as const;
  const source = food
    ? `${food.mine ? "From your foods" : "From Open Food Facts"}, per ${food.basis === "serving" ? `serving${food.servingLabel ? ` (${food.servingLabel})` : ""}` : "100 g"}.${food.mine ? "" : " Check it against the label."}`
    : barcode && !existing
      ? "That barcode isn't in the food database yet, so fill these in from the label."
      : undefined;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}
      >
        <SegmentedControl
          options={SLOTS}
          value={d.slot}
          onChange={(slot) => {
            tick();
            set({ slot });
          }}
        />
        <Group>
          <Field label="Food" value={d.name} onChangeText={(name) => set({ name })} placeholder="What you ate" autoCapitalize="sentences" />
          <View className="min-h-[52px] justify-center px-inset">
            <DateField label="Date" value={d.date} onChange={(date) => set({ date })} />
          </View>
        </Group>
        <Group title="Nutrition" footer={source}>
          {food ? (
            <Field
              label={food.basis === "serving" ? "Servings" : "Amount"}
              unit={food.basis === "serving" ? undefined : "g"}
              value={d.amount}
              onChangeText={(amount) => set({ amount, ...fields(portion(food, parseNumber(amount))) })}
              {...number}
            />
          ) : null}
          <Field label="Calories" value={d.calories} onChangeText={(calories) => set({ calories })} unit="cal" {...number} />
          <Field label="Protein" value={d.protein} onChangeText={(protein) => set({ protein })} unit="g" {...number} />
          <Field label="Carbs" value={d.carbs} onChangeText={(carbs) => set({ carbs })} unit="g" {...number} />
          <Field label="Fat" value={d.fat} onChangeText={(fat) => set({ fat })} unit="g" {...number} />
        </Group>
        {canKeep ? (
          <Group footer="Keeps it on this phone as one serving, so next time you pick it instead of typing it.">
            <View className="min-h-[52px] justify-center px-inset">
              <Toggle label="Save to My foods" value={keep} onChange={setKeep} />
            </View>
          </Group>
        ) : null}
        <View className="gap-item">
          {problem ? <Text className="text-center text-[15px] text-destructive">{problem}</Text> : null}
          <Button className="min-h-[56px] rounded-card" onPress={save}>
            {existing ? "Save changes" : "Save meal"}
          </Button>
          {existing ? (
            <Button variant="ghost" className="min-h-[48px] rounded-card" onPress={remove}>
              Delete meal
            </Button>
          ) : (
            <>
              {myFoods.length && !food ? (
                <Button variant="ghost" className="min-h-[48px] rounded-card" onPress={() => router.replace("/foods")}>
                  Pick from my foods
                </Button>
              ) : null}
              <Button variant="ghost" className="min-h-[48px] rounded-card" onPress={() => router.replace("/scan")}>
                {food || barcode ? "Scan a different barcode" : "Scan a barcode instead"}
              </Button>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
