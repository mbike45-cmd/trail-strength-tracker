import { Stack } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, useHeader } from "@/components/form";
import { ProCard } from "@/components/pro-card";
import { Stepper } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { usePro } from "@/lib/billing";
import { readable } from "@/lib/layout";
import { setDaysPerWeek, useStore } from "@/lib/store";
import { activityColors, scenery, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { formatDuration, formatNumber, goalStreak, weeklyTrend, type TrendWeek } from "@/lib/workouts";

type Metric = "days" | "minutes";
const WEEKS = 8;
const CHART_HEIGHT = 140;

const weekTick = (d: Date) => d.toLocaleDateString(undefined, { month: "numeric", day: "numeric" });
const weekName = (d: Date) => d.toLocaleDateString(undefined, { month: "long", day: "numeric" });

function GoalCard({ done, target, streak }: { done: number; target: number; streak: number }) {
  const c = useThemeColors();
  const left = Math.max(0, target - done);
  const met = left === 0;
  return (
    <View className="gap-item rounded-card bg-card p-inset">
      <View
        accessible
        accessibilityLabel={`${done} of ${target} active days this week. ${met ? "Goal reached." : `${left} to go.`}`}
        className="gap-item"
      >
        <View className="flex-row items-baseline gap-stack">
          <Text className="font-black" style={{ fontSize: 56, lineHeight: 64, fontVariant: ["tabular-nums"] }}>
            {done}
          </Text>
          <Text className="flex-1 text-[17px] text-muted-foreground">
            of {target} active {target === 1 ? "day" : "days"} this week
          </Text>
        </View>
        <View className="flex-row gap-inline">
          {Array.from({ length: target }, (_, i) => (
            <View
              key={i}
              className="h-[12px] flex-1 rounded-full"
              style={{ backgroundColor: i < done ? (met ? activityColors.hike : c.primary) : c.secondary }}
            />
          ))}
        </View>
        <Text className="text-[15px]">
          {met
            ? done > target
              ? `Goal reached, with ${done - target} extra.`
              : "Goal reached. Nice week."
            : `${left} more ${left === 1 ? "day" : "days"} to reach your goal.`}
          {streak > 1 ? ` ${streak} weeks in a row.` : ""}
        </Text>
      </View>
    </View>
  );
}

function WeeksChart({ trend, metric, target }: { trend: TrendWeek[]; metric: Metric; target: number }) {
  const c = useThemeColors();
  const value = (w: TrendWeek) => (metric === "days" ? w.daysActive : w.minutes);
  const peak = Math.max(...trend.map(value), metric === "days" ? target : 1);
  const top = metric === "days" ? Math.max(peak, 1) : peak;
  const label = (w: TrendWeek) => (metric === "days" ? String(w.daysActive) : w.minutes >= 60 ? `${formatNumber(w.minutes / 60)}h` : `${w.minutes}m`);
  return (
    <View
      accessible
      accessibilityLabel={trend
        .map((w) => `Week of ${weekName(w.start)}: ${metric === "days" ? `${w.daysActive} active days` : formatDuration(w.minutes)}`)
        .join(". ")}
    >
      <View style={{ height: CHART_HEIGHT + 20 }}>
        {metric === "days" ? (
          <View
            className="absolute left-0 right-0 flex-row items-center gap-inline"
            style={{ bottom: (target / top) * CHART_HEIGHT - 8 }}
          >
            <View className="flex-1" style={{ height: 2, borderRadius: 1, opacity: 0.6, backgroundColor: activityColors.hike }} />
            <Text className="text-[11px] font-semibold" style={{ color: activityColors.hike }}>
              Goal
            </Text>
          </View>
        ) : null}
        <View className="flex-1 flex-row items-end gap-stack pr-[32px]">
          {trend.map((w, i) => {
            const v = value(w);
            const current = i === trend.length - 1;
            const met = w.daysActive >= target;
            return (
              <View key={w.start.toISOString()} className="flex-1 items-center justify-end">
                <Text
                  numberOfLines={1}
                  className={cn("mb-inline text-[11px]", current ? "font-bold text-foreground" : "text-muted-foreground")}
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {v ? label(w) : ""}
                </Text>
                <View
                  className="w-full rounded-[4px]"
                  style={{
                    height: v ? Math.max(6, (v / top) * CHART_HEIGHT) : 3,
                    backgroundColor: !v ? c.secondary : met ? activityColors.hike : current ? scenery.sun : c.primary,
                  }}
                />
              </View>
            );
          })}
        </View>
      </View>
      <View className="mt-stack flex-row gap-stack pr-[32px]">
        {trend.map((w, i) => (
          <Text
            key={w.start.toISOString()}
            numberOfLines={1}
            className={cn(
              "flex-1 text-center text-[11px]",
              i === trend.length - 1 ? "font-bold text-foreground" : "text-muted-foreground",
            )}
          >
            {i === trend.length - 1 ? "Now" : weekTick(w.start)}
          </Text>
        ))}
      </View>
    </View>
  );
}

export default function ProgressScreen() {
  const header = useHeader();
  const insets = useSafeAreaInsets();
  const { workouts, daysPerWeek } = useStore();
  const { locked } = usePro();
  const [metric, setMetric] = useState<Metric>("days");
  const now = new Date();
  const trend = weeklyTrend(workouts, now, WEEKS);
  const current = trend[trend.length - 1];
  const logged = trend.some((w) => w.count > 0);
  const past = trend.slice(0, -1);
  const reached = trend.filter((w) => w.daysActive >= daysPerWeek).length;
  const average =
    metric === "days"
      ? `${formatNumber(past.reduce((s, w) => s + w.daysActive, 0) / past.length)} active days a week`
      : `${formatDuration(Math.round(past.reduce((s, w) => s + w.minutes, 0) / past.length))} a week`;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Progress" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group, gap: space.group }}
      >
        <View className="gap-item">
          <GoalCard done={current?.daysActive ?? 0} target={daysPerWeek} streak={goalStreak(workouts, now, daysPerWeek)} />
          <Group footer="The AI training week plans for the same number of days.">
            <View className="min-h-[52px] justify-center px-inset py-stack">
              <Stepper
                label="Weekly goal"
                value={daysPerWeek}
                min={1}
                max={7}
                onChange={setDaysPerWeek}
                format={(n) => `${n} ${n === 1 ? "day" : "days"}`}
              />
            </View>
          </Group>
        </View>

        {locked ? (
          <View className="gap-item">
            <Text className="ml-inset text-[22px] font-bold">Last {WEEKS} weeks</Text>
            <ProCard title="The 8-week chart is part of Cairn Pro" detail="See your active days and training time week by week, and how often you reached your goal." />
          </View>
        ) : (
        <View className="gap-item">
          <Text className="ml-inset text-[22px] font-bold">Last {WEEKS} weeks</Text>
          <View className="flex-row gap-stack">
            {(["days", "minutes"] as const).map((m) => (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityState={{ selected: metric === m }}
                onPress={() => setMetric(m)}
                className={cn(
                  "min-h-[44px] flex-1 items-center justify-center rounded-full px-4 active:opacity-60",
                  metric === m ? "bg-primary" : "bg-card",
                )}
              >
                <Text className={cn("text-[15px] font-semibold", metric === m ? "text-primary-foreground" : "text-foreground")}>
                  {m === "days" ? "Active days" : "Time"}
                </Text>
              </Pressable>
            ))}
          </View>
          <View className="gap-inset rounded-card bg-card p-inset">
            <WeeksChart trend={trend} metric={metric} target={daysPerWeek} />
            <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
              {logged
                ? `Before this week you averaged ${average}. You reached your goal in ${reached} of the last ${WEEKS} weeks.`
                : "Log a workout and your weeks will build up here. Examples don't count."}
            </Text>
          </View>
        </View>
        )}
      </ScrollView>
    </View>
  );
}
