import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Link, Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useHeader, WorkoutIcon } from "@/components/form";
import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { readable } from "@/lib/layout";
import { dayTotals } from "@/lib/meals";
import { clearExamples, restoreExamples, setUnits, useStore } from "@/lib/store";
import { styleSummary } from "@/lib/meal-plan";
import { symbolProps } from "@/lib/symbols";
import { scenery, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import {
  dayLabel,
  formatDuration,
  formatNumber,
  fromLb,
  fromMiles,
  unitNames,
  weekSummary,
  workoutSummary,
  workoutTitle,
  type Units,
  type WeekSummary,
  type Workout,
} from "@/lib/workouts";

type Row =
  | { kind: "heading"; key: string; title: string; examples?: boolean }
  | { kind: "workout"; key: string; w: Workout; first: boolean; last: boolean };

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function WeekBlock({ week, units, today }: { week: WeekSummary; units: Units; today: number }) {
  const n = unitNames(units);
  const peak = Math.max(...week.perDay, 1);
  const parts: string[] = [];
  if (week.miles) parts.push(`${formatNumber(fromMiles(week.miles, units))} ${n.distance}`);
  if (week.volumeLb) parts.push(`${formatNumber(fromLb(week.volumeLb, units), 0)} ${n.weight} lifted`);
  if (week.minutes) parts.push(formatDuration(week.minutes));
  return (
    <View
      accessible
      accessibilityLabel={`${week.daysActive} of 7 days active this week`}
      className="overflow-hidden rounded-hero bg-primary p-margin"
    >
      <Image source={require("../assets/woods.jpg")} contentFit="cover" contentPosition="right" style={StyleSheet.absoluteFill} />
      <LinearGradient colors={scenery.scrim} style={StyleSheet.absoluteFill} />
      <Text className="text-[15px] font-semibold" style={{ color: scenery.inkSoft }}>
        This week
      </Text>
      <View className="flex-row items-baseline gap-stack">
        <Text
          className="font-black"
          style={{ color: scenery.ink, fontSize: 112, lineHeight: 130, letterSpacing: -4, fontVariant: ["tabular-nums"] }}
        >
          {week.daysActive}
        </Text>
        <Text className="text-[22px] font-semibold" style={{ color: scenery.ink }}>
          {week.daysActive === 1 ? "day active" : "days active"}
        </Text>
      </View>
      <View className="mt-stack flex-row items-end gap-stack" style={{ height: 64 }}>
        {week.perDay.map((minutes, i) => (
          <View
            key={DAY_NAMES[i]}
            className="flex-1 rounded-[4px]"
            style={{
              height: minutes ? 10 + (minutes / peak) * 54 : 4,
              backgroundColor: minutes ? scenery.sun : scenery.restDay,
            }}
          />
        ))}
      </View>
      <View className="mt-stack flex-row gap-stack">
        {DAYS.map((d, i) => (
          <Text
            key={DAY_NAMES[i]}
            className={cn("flex-1 text-center text-[13px]", i === today && "font-bold")}
            style={{ color: i === today ? scenery.sun : scenery.inkSoft }}
          >
            {d}
          </Text>
        ))}
      </View>
      <Text className="mt-inset text-[15px]" style={{ color: scenery.ink, fontVariant: ["tabular-nums"] }}>
        {parts.length ? parts.join(" · ") : "Log a workout to start your week."}
      </Text>
    </View>
  );
}

export default function Home() {
  const { workouts, meals, units, loaded, plan, goal, daysPerWeek, mealPlan } = useStore();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const header = useHeader();
  const now = new Date();
  const week = weekSummary(workouts, now);
  const eaten = dayTotals(meals, now);

  const byDate = (a: Workout, b: Workout) => b.date.localeCompare(a.date);
  const mine = workouts.filter((w) => !w.sample).sort(byDate);
  const samples = workouts.filter((w) => w.sample).sort(byDate);
  const rows: Row[] = [];
  const add = (title: string, list: Workout[], examples?: boolean) => {
    if (!list.length) return;
    rows.push({ kind: "heading", key: title, title, examples });
    list.forEach((w, i) => rows.push({ kind: "workout", key: w.id, w, first: i === 0, last: i === list.length - 1 }));
  };
  add("Recent", mine);
  add("Examples", samples, true);

  const removeExamples = () => {
    const removed = clearExamples();
    toast.show({ message: "Examples cleared", action: { label: "Undo", onPress: () => restoreExamples(removed) } });
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Cairn", headerLargeTitleEnabled: true }} />
      <HeaderActions
        actions={[
          {
            icon: "ellipsis.circle",
            label: "More",
            menu: [
              { label: "Import from Samsung Health", icon: "square.and.arrow.down", onPress: () => router.push("/import") },
              units === "imperial"
                ? { label: "Use kilometres and kilograms", icon: "ruler", onPress: () => setUnits("metric") }
                : { label: "Use miles and pounds", icon: "ruler", onPress: () => setUnits("imperial") },
              ...(samples.length ? [{ label: "Clear examples", icon: "trash" as const, onPress: removeExamples }] : []),
            ],
          },
        ]}
      />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...readable,
          paddingHorizontal: space.inset,
          paddingTop: space.stack,
          paddingBottom: insets.bottom + 120,
        }}
        ListHeaderComponent={
          <View className="gap-item">
            <WeekBlock week={week} units={units} today={(now.getDay() + 6) % 7} />
            <Link href="/progress" asChild>
              <Pressable accessibilityRole="button" className="rounded-card bg-card active:bg-secondary">
                <View className="min-h-[68px] flex-row items-center gap-item px-inset py-item">
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold">Progress</Text>
                    <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                      {`${week.daysActive} of ${daysPerWeek} goal days this week · 8-week trend`}
                    </Text>
                  </View>
                  <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={colors.mutedForeground} />
                </View>
              </Pressable>
            </Link>
            <Link href="/meals" asChild>
              <Pressable accessibilityRole="button" className="rounded-card bg-card active:bg-secondary">
                <View className="min-h-[68px] flex-row items-center gap-item px-inset py-item">
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold">Meals</Text>
                    <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                      {eaten.count
                        ? `${formatNumber(eaten.calories, 0)} cal today · ${eaten.count} ${eaten.count === 1 ? "meal" : "meals"}`
                        : "Log what you eat, or scan a barcode"}
                    </Text>
                  </View>
                  <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={colors.mutedForeground} />
                </View>
              </Pressable>
            </Link>
            <Link href="/meal-plan" asChild>
              <Pressable accessibilityRole="button" className="rounded-card bg-card active:bg-secondary">
                <View className="min-h-[68px] flex-row items-center gap-item px-inset py-item">
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold">{mealPlan ? "Your meal week" : "Meal ideas for the week"}</Text>
                    <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                      {mealPlan ? `${styleSummary(mealPlan.styles)} · about ${formatNumber(mealPlan.calories, 0)} cal a day` : "Low-calorie meals from foods you like"}
                    </Text>
                  </View>
                  <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={colors.mutedForeground} />
                </View>
              </Pressable>
            </Link>
            <Link href="/plan" asChild>
              <Pressable accessibilityRole="button" className="rounded-card bg-card active:bg-secondary">
                <View className="min-h-[68px] flex-row items-center gap-item px-inset py-item">
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold">{plan ? "Your training week" : "Plan my week"}</Text>
                    <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                      {plan ? goal : "A suggested week from your goal and recent workouts"}
                    </Text>
                  </View>
                  <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={colors.mutedForeground} />
                </View>
              </Pressable>
            </Link>
          </View>
        }
        ListEmptyComponent={
          loaded ? (
            <Text className="mt-group text-center text-[15px] text-muted-foreground">
              Your hikes and gym sessions will be listed here.
            </Text>
          ) : undefined
        }
        renderItem={({ item }) =>
          item.kind === "heading" ? (
            <View className="mb-stack ml-inset mt-group min-h-[44px] flex-row items-end justify-between">
              <Text className="pb-stack text-[22px] font-bold">{item.title}</Text>
              {item.examples ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={removeExamples}
                  className="min-h-[44px] min-w-[44px] items-end justify-end pb-stack pr-inset active:opacity-60"
                >
                  <Text className="text-[17px] text-primary">Clear</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <Link href={{ pathname: "/workout/[id]", params: { id: item.w.id } }} asChild>
              <Pressable
                accessibilityRole="button"
                className={cn(
                  "bg-card active:bg-secondary",
                  item.first && "rounded-t-card",
                  item.last && "rounded-b-card",
                )}
              >
                <View className="min-h-[68px] flex-row items-center gap-item px-inset py-item">
                  <WorkoutIcon type={item.w.type} />
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold">{workoutTitle(item.w)}</Text>
                    <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                      {workoutSummary(item.w, units)}
                    </Text>
                  </View>
                  <Text className="text-[13px] text-muted-foreground">{dayLabel(new Date(item.w.date), now)}</Text>
                </View>
                {item.last ? null : <View className="ml-[68px] h-hairline bg-border" />}
              </Pressable>
            </Link>
          )
        }
      />
      <View
        className="absolute bottom-0 left-0 right-0 bg-background px-margin pt-item"
        style={{ paddingBottom: insets.bottom + space.item }}
      >
        <View style={readable}>
          <Button className="min-h-[56px] rounded-card" onPress={() => router.push("/log")}>
            Log workout
          </Button>
        </View>
      </View>
    </View>
  );
}
