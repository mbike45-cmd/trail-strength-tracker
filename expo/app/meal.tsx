import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { SymbolView } from "expo-symbols";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, type ScrollViewInstance, View } from "react-native";

import { Field, Group, useHeader } from "@/components/form";
import { DateField, SegmentedControl, Toggle } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { searchFoodDatabase } from "@/lib/food-lookup";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { convertAmount, findSavedFood, mealStart, MEASURE_LABEL, measuresFor, MIN_FOOD_QUERY, portionBy, SLOT_LABEL, SLOTS, type Food, type Meal, type MealSlot, type Measure, type Nutrition } from "@/lib/meals";
import { deleteMeal, newId, saveFood, saveMeal, useStore } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { formatNumber, parseNumber } from "@/lib/workouts";

type Draft = { slot: MealSlot; date: Date; name: string; amount: string; measure: Measure; calories: string; protein: string; carbs: string; fat: string };

// A stored number as the text of its field: empty when nothing was entered.
// A food starts at one serving, or 100 g when its figures are per 100 g.
const startFor = (f: Food): { amount: number; measure: Measure } => (f.basis === "100g" ? { amount: 100, measure: "g" } : { amount: 1, measure: "serving" });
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
  const { id, food, barcode, slot, date } = useLocalSearchParams<{ id?: string; food?: string; barcode?: string; slot?: string; date?: string }>();
  const { loaded, meals } = useStore();
  const header = useHeader();
  const existing = id ? meals.find((m) => m.id === id) : undefined;
  return (
    <>
      <Stack.Screen options={{ ...header, title: id ? "Edit meal" : "Log meal" }} />
      {loaded ? <MealForm existing={existing} initialFood={readFood(food)} initialBarcode={barcode} slot={slot} date={date} /> : <View className="flex-1 bg-background" />}
    </>
  );
}

type Search = { state: "idle" } | { state: "busy" } | { state: "offline" } | { state: "done"; query: string; foods: Food[] };

function searchFooter(search: Search): string {
  if (search.state === "offline") return "Couldn't reach the food database. Check your connection and try again, or fill the numbers in yourself.";
  if (search.state === "done") {
    return search.foods.length
      ? "Tap the closest match to fill in its numbers. These are packaged products from Open Food Facts, so check them against yours."
      : `Nothing for "${search.query}" in the food database. Try a shorter name or a brand, or fill the numbers in yourself.`;
  }
  return "Searches Open Food Facts, a public database of packaged foods, for the name above. Only that name is sent.";
}

function ResultRow({ food, onPress }: { food: Food; onPress: () => void }) {
  const basis = food.basis === "serving" ? food.servingLabel || "1 serving" : "100 g";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Use ${food.name}`} onPress={onPress} className="min-h-[64px] flex-row items-center gap-item px-inset py-item active:bg-secondary">
      <View className="flex-1">
        <Text className="text-[17px] font-semibold" numberOfLines={2}>
          {food.name}
        </Text>
        <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
          {[food.brand, `per ${basis}`].filter(Boolean).join(" · ")}
        </Text>
      </View>
      <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {`${formatNumber(food.per.calories, 0)} cal`}
      </Text>
    </Pressable>
  );
}

function ResultSkeleton() {
  return (
    <View className="min-h-[64px] justify-center gap-2 px-inset">
      <View className="h-[14px] w-2/3 rounded-full bg-muted" />
      <View className="h-[12px] w-1/3 rounded-full bg-muted" />
    </View>
  );
}

const EMPTY = { name: "", amount: "", measure: "serving", calories: "", protein: "", carbs: "", fat: "" } as const;

function MealForm({ existing, initialFood, initialBarcode, slot, date }: { existing: Meal | undefined; initialFood: Food | undefined; initialBarcode: string | undefined; slot: string | undefined; date: string | undefined }) {
  const scroller = useRef<ScrollViewInstance>(null);
  // The barcode belongs to the first item only; the next item added to the meal starts without one.
  const [barcode, setBarcode] = useState(initialBarcode);
  const router = useRouter();
  const toast = useToast();
  const c = useThemeColors();
  // The food the figures come from: scanned, picked from My foods, or chosen from a name search below.
  const [food, setFood] = useState(initialFood);
  const [search, setSearch] = useState<Search>({ state: "idle" });
  const [d, setD] = useState<Draft>(() => {
    const start = food ? startFor(food) : undefined;
    const begin = mealStart(slot, date, new Date());
    return {
      slot: existing?.slot ?? begin.slot,
      date: existing ? new Date(existing.date) : begin.date,
      name: existing?.name ?? food?.name ?? "",
      amount: start ? String(start.amount) : "",
      measure: start?.measure ?? "serving",
      ...fields(existing ?? (food && start ? portionBy(food, start.amount, start.measure) : { calories: 0, protein: 0, carbs: 0, fat: 0 })),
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
  // Sends the typed name to the food database, only when the person asks.
  const find = async () => {
    const query = d.name.trim();
    if (query.length < MIN_FOOD_QUERY) {
      setProblem("Type the food's name first, then look it up.");
      return;
    }
    setProblem("");
    setSearch({ state: "busy" });
    const result = await searchFoodDatabase(query);
    setSearch("problem" in result ? { state: "offline" } : { state: "done", query, foods: result.foods });
  };
  const pick = (f: Food) => {
    tick();
    const start = startFor(f);
    setFood(f);
    set({ name: f.name, amount: String(start.amount), measure: start.measure, ...fields(portionBy(f, start.amount, start.measure)) });
    setSearch({ state: "idle" });
  };
  const measures = food ? measuresFor(food) : [];
  // Switching between servings, grams and ounces keeps the same amount of food.
  const changeMeasure = (measure: Measure) => {
    if (!food) return;
    tick();
    const amount = convertAmount(food, parseNumber(d.amount), d.measure, measure);
    set({ measure, amount: amount ? String(amount) : "", ...fields(portionBy(food, amount, measure)) });
  };
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/meals");
  };

  // Saves what is on the form; false when it can't be saved yet.
  const store = (): boolean => {
    const name = d.name.trim();
    if (!name) {
      setProblem("Name what you ate.");
      return false;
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
    toast.show({ message: existing ? "Changes saved" : kept ? `${name} logged and saved to your foods` : `${name} added to ${SLOT_LABEL[meal.slot].toLowerCase()}`, symbol: "checkmark.circle.fill" });
    return true;
  };
  const save = () => {
    if (store()) leave();
  };
  // Saves this item and clears the form for the next one in the same meal and day.
  const saveAndAddAnother = () => {
    if (!store()) return;
    setFood(undefined);
    setBarcode(undefined);
    setKeep(false);
    setSearch({ state: "idle" });
    setD((prev) => ({ ...prev, ...EMPTY }));
    scroller.current?.scrollTo({ y: 0, animated: true });
  };
  // From a logged item: a new, separate item for the same meal and day, leaving this one as it is.
  const addToMeal = () => {
    if (!existing) return;
    router.replace({ pathname: "/meal", params: { slot: existing.slot, date: existing.date } });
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
        ref={scroller}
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
          <Field
            label="Food"
            value={d.name}
            onChangeText={(name) => set({ name })}
            placeholder="What you ate"
            autoCapitalize="sentences"
            returnKeyType={existing ? "done" : "search"}
            onSubmitEditing={existing ? undefined : find}
          />
          <View className="min-h-[52px] justify-center px-inset">
            <DateField label="Date" value={d.date} onChange={(date) => set({ date })} />
          </View>
        </Group>
        {existing ? (
          <Group footer={`Logs a separate item under the same ${SLOT_LABEL[existing.slot].toLowerCase()}. ${existing.name} stays as it is.`}>
            <Pressable accessibilityRole="button" onPress={addToMeal} className="min-h-[52px] flex-row items-center gap-item px-inset active:bg-secondary">
              <SymbolView {...symbolProps("plus")} size={20} tintColor={c.primary} />
              <Text className="flex-1 text-[17px] text-primary">Add another item to this meal</Text>
            </Pressable>
          </Group>
        ) : (
          <Group footer={searchFooter(search)}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: search.state === "busy" }}
              disabled={search.state === "busy"}
              onPress={find}
              className="min-h-[52px] flex-row items-center gap-item px-inset active:bg-secondary"
            >
              <SymbolView {...symbolProps("magnifyingglass")} size={20} tintColor={c.primary} />
              <Text className="flex-1 text-[17px] text-primary">{search.state === "busy" ? "Looking it up…" : "Look up nutrition"}</Text>
            </Pressable>
            {search.state === "busy" ? [0, 1, 2].map((i) => <ResultSkeleton key={i} />) : null}
            {search.state === "done" ? search.foods.map((f, i) => <ResultRow key={`${f.barcode}-${i}`} food={f} onPress={() => pick(f)} />) : null}
          </Group>
        )}
        <Group title="Nutrition" footer={source}>
          {food && measures.length > 1 ? (
            <View className="px-inset py-item">
              <SegmentedControl options={measures.map((value) => ({ label: MEASURE_LABEL[value], value }))} value={d.measure} onChange={changeMeasure} />
            </View>
          ) : null}
          {food ? (
            <Field
              label={d.measure === "serving" ? "Servings" : "Amount"}
              unit={d.measure === "serving" ? undefined : d.measure}
              value={d.amount}
              onChangeText={(amount) => set({ amount, ...fields(portionBy(food, parseNumber(amount), d.measure)) })}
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
          <Button tone="meal" className="min-h-[56px] rounded-card" onPress={save}>
            {existing ? "Save changes" : "Save meal"}
          </Button>
          {existing ? (
            <Button variant="ghost" className="min-h-[48px] rounded-card" onPress={remove}>
              Delete meal
            </Button>
          ) : (
            <>
              <Button tone="meal" variant="tinted" className="min-h-[56px] rounded-card" onPress={saveAndAddAnother}>
                Save and add another item
              </Button>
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
