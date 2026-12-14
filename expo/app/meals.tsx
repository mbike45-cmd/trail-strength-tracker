import { Link, Stack, useRouter } from "expo-router";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MealIcon, useHeader } from "@/components/form";
import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { readable } from "@/lib/layout";
import { dayTotals, mealsByDay, SLOT_LABEL, type Meal } from "@/lib/meals";
import { clearExamples, restoreExamples, useStore } from "@/lib/store";
import { space } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { dayLabel, formatNumber } from "@/lib/workouts";

type Row =
  | { kind: "heading"; key: string; title: string; trailing?: string; examples?: boolean }
  | { kind: "meal"; key: string; m: Meal; first: boolean; last: boolean };

export default function MealsScreen() {
  const { meals, loaded } = useStore();
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const now = new Date();
  const today = dayTotals(meals, now);

  const rows: Row[] = [];
  const add = (heading: Omit<Extract<Row, { kind: "heading" }>, "kind">, list: Meal[]) => {
    rows.push({ kind: "heading", ...heading });
    list.forEach((m, i) => rows.push({ kind: "meal", key: m.id, m, first: i === 0, last: i === list.length - 1 }));
  };
  for (const day of mealsByDay(meals.filter((m) => !m.sample))) {
    add({ key: day.key, title: dayLabel(day.date, now), trailing: `${formatNumber(day.calories, 0)} cal` }, day.meals);
  }
  const samples = meals.filter((m) => m.sample);
  if (samples.length) add({ key: "examples", title: "Examples", examples: true }, samples);

  const removeExamples = () => {
    const removed = clearExamples();
    toast.show({ message: "Examples cleared", action: { label: "Undo", onPress: () => restoreExamples(removed) } });
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Meals" }} />
      <HeaderActions actions={[
          { icon: "sparkles", label: "Meal ideas", onPress: () => router.push("/meal-plan") },
          { icon: "book", label: "My foods", onPress: () => router.push("/foods") },
        ]} />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: space.inset, paddingTop: space.stack, paddingBottom: insets.bottom + 120 }}
        ListHeaderComponent={
          <View accessible accessibilityLabel={`${formatNumber(today.calories, 0)} calories eaten today`} className="px-inset pb-stack pt-item">
            <Text className="text-[15px] font-semibold text-muted-foreground">Today</Text>
            <View className="flex-row items-baseline gap-stack">
              <Text className="font-black text-foreground" style={{ fontSize: 80, lineHeight: 94, letterSpacing: -3, fontVariant: ["tabular-nums"] }}>
                {formatNumber(today.calories, 0)}
              </Text>
              <Text className="text-[22px] font-semibold">cal</Text>
            </View>
            <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {today.count
                ? `${formatNumber(today.protein, 0)} g protein · ${formatNumber(today.carbs, 0)} g carbs · ${formatNumber(today.fat, 0)} g fat`
                : "Nothing logged yet today."}
            </Text>
          </View>
        }
        ListEmptyComponent={
          loaded ? <Text className="mt-group text-center text-[15px] text-muted-foreground">Your meals will be listed here, day by day.</Text> : undefined
        }
        renderItem={({ item }) =>
          item.kind === "heading" ? (
            <View className="mb-stack ml-inset mt-group min-h-[44px] flex-row items-end justify-between">
              <Text className="pb-stack text-[22px] font-bold">{item.title}</Text>
              {item.examples ? (
                <Pressable accessibilityRole="button" onPress={removeExamples} className="min-h-[44px] min-w-[44px] items-end justify-end pb-stack pr-inset active:opacity-60">
                  <Text className="text-[17px] text-primary">Clear</Text>
                </Pressable>
              ) : (
                <Text className="pb-stack pr-inset text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {item.trailing}
                </Text>
              )}
            </View>
          ) : (
            <Link href={{ pathname: "/meal", params: { id: item.m.id } }} asChild>
              <Pressable accessibilityRole="button" className={cn("bg-card active:bg-secondary", item.first && "rounded-t-card", item.last && "rounded-b-card")}>
                <View className="min-h-[68px] flex-row items-center gap-item px-inset py-item">
                  <MealIcon slot={item.m.slot} />
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold" numberOfLines={1}>
                      {item.m.name}
                    </Text>
                    <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                      {[SLOT_LABEL[item.m.slot], item.m.brand].filter(Boolean).join(" · ")}
                    </Text>
                  </View>
                  <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                    {`${formatNumber(item.m.calories, 0)} cal`}
                  </Text>
                </View>
                {item.last ? null : <View className="ml-[68px] h-hairline bg-border" />}
              </Pressable>
            </Link>
          )
        }
      />
      <View className="absolute bottom-0 left-0 right-0 bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable} className="flex-row gap-item">
          <Button tone="meal" variant="tinted" className="min-h-[56px] flex-1 rounded-card" onPress={() => router.push("/scan")}>
            Scan barcode
          </Button>
          <Button tone="meal" className="min-h-[56px] flex-1 rounded-card" onPress={() => router.push("/meal")}>
            Log meal
          </Button>
        </View>
      </View>
    </View>
  );
}
