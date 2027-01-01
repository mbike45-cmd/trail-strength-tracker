import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Link, Redirect, Stack, useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback } from "react";
import { Alert, BackHandler, FlatList, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useHeader } from "@/components/form";
import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { WorkoutRow } from "@/components/workout-row";
import { useSteps } from "@/lib/healthSteps";
import { readable } from "@/lib/layout";
import { dayTotals } from "@/lib/meals";
import { clearExamples, restoreExamples, setUnits, useStore } from "@/lib/store";
import { styleSummary } from "@/lib/meal-plan";
import { formatSteps, stepsToday } from "@/lib/steps";
import { symbolProps } from "@/lib/symbols";
import { scenery, space, type Tone, useThemeColors, useTone } from "@/lib/theme";
import { cn } from "@/lib/utils";
import {
  formatDuration,
  formatNumber,
  fromLb,
  fromMiles,
  recentDaysOf,
  recentWindowLabel,
  splitRecent,
  unitNames,
  weekSummary,
  type Units,
  type WeekSummary,
  type Workout,
} from "@/lib/workouts";

type Row =
  | { kind: "heading"; key: string; title: string; examples?: boolean }
  | { kind: "note"; key: string; text: string }
  | { kind: "archive"; key: string; count: number; days: number }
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

type HomeRowProps = {
  href: "/progress" | "/steps" | "/meals" | "/meal-plan" | "/recipes" | "/plan";
  tone: Tone;
  icon: "chart.bar" | "figure.walk" | "fork.knife" | "sparkles" | "books.vertical" | "calendar";
  title: string;
  detail: string;
};

/** A way into one area of the app, on that area's own color. */
function HomeRow({ href, tone, icon, title, detail }: HomeRowProps) {
  const t = useTone(tone);
  const colors = useThemeColors();
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="button" className="rounded-card active:opacity-80" style={{ backgroundColor: t.soft }}>
        <View className="min-h-[68px] flex-row items-center gap-item px-inset py-item">
          <View className="h-[40px] w-[40px] items-center justify-center rounded-full" style={{ backgroundColor: t.fill }}>
            <SymbolView {...symbolProps(icon)} size={22} tintColor={t.ink} />
          </View>
          <View className="flex-1">
            <Text className="text-[17px] font-semibold">{title}</Text>
            <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
              {detail}
            </Text>
          </View>
          <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={colors.mutedForeground} />
        </View>
      </Pressable>
    </Link>
  );
}

/** The first open after install goes to the walkthrough; every later one opens straight on home. */
export default function Home() {
  const { loaded, walkthroughSeen } = useStore();
  if (loaded && !walkthroughSeen) return <Redirect href="/walkthrough" />;
  return <HomeScreen />;
}

function HomeScreen() {
  const { workouts, meals, units, loaded, plan, goal, daysPerWeek, mealPlan, steps, stepGoal, recentDays, recipeDraft, recipes } = useStore();
  const stepsStatus = useSteps().status;
  const colors = useThemeColors();
  const tone = useTone("workout");
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const header = useHeader();

  // Android Back on the home screen asks before leaving; other screens keep going back as usual.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        Alert.alert("Do you want to exit Cairn?", undefined, [
          { text: "Stay", style: "cancel" },
          { text: "Exit", onPress: () => BackHandler.exitApp() },
        ]);
        return true;
      });
      return () => sub.remove();
    }, []),
  );
  const now = new Date();
  const week = weekSummary(workouts, now);
  const eaten = dayTotals(meals, now);
  const walked = stepsToday(steps, now);

  const keptDays = recentDaysOf(recentDays);
  const { recent, archived } = splitRecent(workouts, now, keptDays);
  const samples = workouts.filter((w) => w.sample).sort((a, b) => b.date.localeCompare(a.date));
  const rows: Row[] = [];
  const add = (title: string, list: Workout[], examples?: boolean) => {
    if (!list.length) return;
    rows.push({ kind: "heading", key: title, title, examples });
    list.forEach((w, i) => rows.push({ kind: "workout", key: w.id, w, first: i === 0, last: i === list.length - 1 }));
  };
  add("Recent", recent);
  // The archive row stays whenever the person has workouts, so the days setting behind it is always reachable.
  if (recent.length || archived.length) {
    if (!recent.length) {
      rows.push({ kind: "heading", key: "Recent", title: "Recent" });
      rows.push({
        kind: "note",
        key: "nothing-recent",
        text: keptDays === 1 ? "Nothing logged today." : `Nothing logged in ${recentWindowLabel(keptDays)}.`,
      });
    }
    rows.push({ kind: "archive", key: "archive", count: archived.length, days: keptDays });
  }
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
              { label: "Settings", icon: "gearshape", onPress: () => router.push("/settings") },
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
            <HomeRow
              href="/progress"
              tone="progress"
              icon="chart.bar"
              title="Progress"
              detail={`${week.daysActive} of ${daysPerWeek} goal days this week · 8-week trend`}
            />
            <HomeRow
              href="/steps"
              tone="progress"
              icon="figure.walk"
              title="Steps"
              detail={
                stepsStatus === "on" || walked
                  ? `${formatSteps(walked)} of ${formatSteps(stepGoal)} today`
                  : "See the steps your phone counts"
              }
            />
            <HomeRow
              href="/meals"
              tone="meal"
              icon="fork.knife"
              title="Meals"
              detail={
                eaten.count
                  ? `${formatNumber(eaten.calories, 0)} cal today · ${eaten.count} ${eaten.count === 1 ? "meal" : "meals"}`
                  : "Log what you eat, or scan a barcode"
              }
            />
            <HomeRow
              href="/meal-plan"
              tone="ideas"
              icon="sparkles"
              title={mealPlan ? "Your meal week" : "Meal ideas for the week"}
              detail={
                mealPlan
                  ? `${styleSummary(mealPlan.styles)} · about ${formatNumber(mealPlan.calories, 0)} cal a day`
                  : "Low-calorie meals from foods you like"
              }
            />
            <HomeRow
              href="/recipes"
              tone="ideas"
              icon="books.vertical"
              title="Ask for a recipe"
              detail={
                recipeDraft
                  ? `Continue: ${recipeDraft.base?.name ?? recipeDraft.question}`
                  : recipes.length
                    ? `${recipes.length} saved ${recipes.length === 1 ? "recipe" : "recipes"}`
                    : "Any dish, fitted to how you eat"
              }
            />
            <HomeRow
              href="/plan"
              tone="plan"
              icon="calendar"
              title={plan ? "Your training week" : "Plan my week"}
              detail={plan ? goal : "A suggested week from your goal and recent workouts"}
            />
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
          ) : item.kind === "note" ? (
            <Text className="ml-inset text-[15px] text-muted-foreground">{item.text}</Text>
          ) : item.kind === "archive" ? (
            <Link href="/archive" asChild>
              <Pressable accessibilityRole="button" className="mt-item rounded-card bg-card active:bg-secondary">
                <View className="min-h-[56px] flex-row items-center gap-item px-inset py-item">
                  <SymbolView {...symbolProps("archivebox")} size={22} tintColor={tone.text} />
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold">Archive</Text>
                    <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                      {item.count
                        ? `${item.count} earlier ${item.count === 1 ? "workout" : "workouts"} · Recent keeps ${item.days} ${item.days === 1 ? "day" : "days"}`
                        : `Recent keeps ${item.days} ${item.days === 1 ? "day" : "days"} · Tap to change`}
                    </Text>
                  </View>
                  <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={colors.mutedForeground} />
                </View>
              </Pressable>
            </Link>
          ) : (
            <WorkoutRow workout={item.w} units={units} now={now} first={item.first} last={item.last} />
          )
        }
      />
      <View
        className="absolute bottom-0 left-0 right-0 bg-background px-margin pt-item"
        style={{ paddingBottom: insets.bottom + space.item }}
      >
        <View style={readable}>
          <Button tone="workout" className="min-h-[56px] rounded-card" onPress={() => router.push("/log")}>
            Log workout
          </Button>
        </View>
      </View>
    </View>
  );
}
