import { Stack } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, useHeader } from "@/components/form";
import { Stepper } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useSteps, type StepsStatus } from "@/lib/healthSteps";
import { readable } from "@/lib/layout";
import {
  daysAtGoal,
  formatSteps,
  MAX_STEP_GOAL,
  MIN_STEP_GOAL,
  STEP_GOAL_STEP,
  stepsLeft,
  stepWeek,
  type StepDay,
} from "@/lib/steps";
import { setStepGoal, useStore } from "@/lib/store";
import { space, useThemeColors, useTone } from "@/lib/theme";
import { cn } from "@/lib/utils";

const CHART_HEIGHT = 120;
const dayLetter = (d: Date) => d.toLocaleDateString(undefined, { weekday: "narrow" });
const dayName = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long" });
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

const NOTE: Partial<Record<StepsStatus, string>> = {
  unavailable: "Steps show in the Android app on your phone.",
  setup: "Health Connect isn't set up on this phone. Install or update it from Google Play, then come back.",
  off: "Cairn can show the steps your phone already counts. Samsung Health shares them through Health Connect; Cairn only reads the daily totals.",
};

function TodayCard({ steps, goal }: { steps: number; goal: number }) {
  const c = useThemeColors();
  const t = useTone("progress");
  const left = stepsLeft(steps, goal);
  return (
    <View
      accessible
      accessibilityLabel={`${formatSteps(steps)} of ${formatSteps(goal)} steps today. ${left ? `${formatSteps(left)} to go.` : "Goal reached."}`}
      className="gap-item rounded-card bg-card p-inset"
    >
      <View className="flex-row items-baseline gap-stack">
        <Text className="font-black" style={{ fontSize: 56, lineHeight: 64, fontVariant: ["tabular-nums"] }}>
          {formatSteps(steps)}
        </Text>
        <Text className="flex-1 text-[17px] text-muted-foreground">steps today</Text>
      </View>
      <View className="h-[12px] overflow-hidden rounded-full" style={{ backgroundColor: c.secondary }}>
        <View className="h-[12px] rounded-full" style={{ width: `${Math.min(100, (steps / goal) * 100)}%`, backgroundColor: t.fill }} />
      </View>
      <Text className="text-[15px]">
        {left ? `${formatSteps(left)} more to reach ${formatSteps(goal)}.` : `Goal of ${formatSteps(goal)} reached. Nice walking.`}
      </Text>
    </View>
  );
}

function DaysChart({ week, goal }: { week: StepDay[]; goal: number }) {
  const c = useThemeColors();
  const t = useTone("progress");
  const top = Math.max(goal, ...week.map((d) => d.steps));
  return (
    <View accessible accessibilityLabel={week.map((d) => `${dayName(d.date)}: ${formatSteps(d.steps)} steps`).join(". ")}>
      <View style={{ height: CHART_HEIGHT + 20 }}>
        <View className="absolute left-0 right-0 flex-row items-center gap-inline" style={{ bottom: (goal / top) * CHART_HEIGHT - 8 }}>
          <View className="flex-1" style={{ height: 2, borderRadius: 1, opacity: 0.5, backgroundColor: t.text }} />
          <Text className="text-[11px] font-semibold" style={{ color: t.text }}>
            Goal
          </Text>
        </View>
        <View className="flex-1 flex-row items-end gap-stack pr-[32px]">
          {week.map((d) => (
            <View key={d.date.toISOString()} className="flex-1 items-center justify-end">
              <Text
                numberOfLines={1}
                className={cn("mb-inline text-[11px]", d.today ? "font-bold text-foreground" : "text-muted-foreground")}
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {d.steps ? short(d.steps) : ""}
              </Text>
              <View
                className="w-full rounded-[4px]"
                style={{
                  height: d.steps ? Math.max(6, (d.steps / top) * CHART_HEIGHT) : 3,
                  backgroundColor: d.steps ? t.fill : c.secondary,
                  opacity: !d.steps || d.steps >= goal ? 1 : 0.5,
                }}
              />
            </View>
          ))}
        </View>
      </View>
      <View className="mt-stack flex-row gap-stack pr-[32px]">
        {week.map((d) => (
          <Text
            key={d.date.toISOString()}
            className={cn("flex-1 text-center text-[11px]", d.today ? "font-bold text-foreground" : "text-muted-foreground")}
          >
            {dayLetter(d.date)}
          </Text>
        ))}
      </View>
    </View>
  );
}

export default function StepsScreen() {
  const header = useHeader();
  const insets = useSafeAreaInsets();
  const { steps, stepGoal } = useStore();
  const { status, asking, allow } = useSteps();
  const [refused, setRefused] = useState(false);
  const week = stepWeek(steps, new Date());
  const today = week[week.length - 1]?.steps ?? 0;
  const hasData = week.some((d) => d.steps > 0);
  const reached = daysAtGoal(week, stepGoal);
  const note = NOTE[status];

  const turnOn = async () => {
    setRefused(false);
    if ((await allow()) === "off") setRefused(true);
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Steps" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group, gap: space.group }}
      >
        <View className="gap-item">
          {status === "on" || hasData ? <TodayCard steps={today} goal={stepGoal} /> : null}
          {note ? (
            <View className="gap-item rounded-card bg-card p-inset">
              <Text className="text-[17px]" style={{ lineHeight: 22 }}>
                {note}
              </Text>
              {refused ? (
                <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                  Steps weren't allowed. If no permission screen appeared, install the newest Cairn and try again.
                </Text>
              ) : null}
              {status === "off" ? (
                <Button tone="progress" className="min-h-[56px] rounded-card" disabled={asking} style={{ opacity: asking ? 0.5 : 1 }} onPress={turnOn}>
                  {asking ? "Asking…" : "Show my steps"}
                </Button>
              ) : null}
            </View>
          ) : null}
          <Group footer="A day counts once you reach this many steps.">
            <View className="min-h-[52px] justify-center px-inset py-stack">
              <Stepper
                label="Daily goal"
                value={stepGoal}
                min={MIN_STEP_GOAL}
                max={MAX_STEP_GOAL}
                step={STEP_GOAL_STEP}
                onChange={setStepGoal}
                format={(n) => `${formatSteps(n)} steps`}
              />
            </View>
          </Group>
        </View>

        {status === "on" || hasData ? (
          <View className="gap-item">
            <Text className="ml-inset text-[22px] font-bold">Last 7 days</Text>
            <View className="gap-inset rounded-card bg-card p-inset">
              <DaysChart week={week} goal={stepGoal} />
              <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                {hasData
                  ? `You reached your goal on ${reached} of the last 7 days.`
                  : "No steps have arrived yet. In Samsung Health, check that syncing with Health Connect is turned on."}
              </Text>
            </View>
          </View>
        ) : null}

        <Text className="mx-inset text-[13px] text-muted-foreground" style={{ lineHeight: 18 }}>
          Your phone counts the steps and Samsung Health shares them through Health Connect. Cairn refreshes them when
          you open it and about once a minute while it is on screen, so the number can trail Samsung Health by a few
          minutes. Step totals stay on this phone.
        </Text>
      </ScrollView>
    </View>
  );
}
