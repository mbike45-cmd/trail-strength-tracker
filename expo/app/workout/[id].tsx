import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, Stat, useHeader } from "@/components/form";
import { EmptyState, HeaderActions } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { readable } from "@/lib/layout";
import { deleteWorkout, restoreWorkouts, useStore } from "@/lib/store";
import { space } from "@/lib/theme";
import {
  formatDuration,
  formatNumber,
  fromFeet,
  fromLb,
  fromMiles,
  speedMph,
  totalVolume,
  TYPE_LABEL,
  unitNames,
  workoutTitle,
  type Units,
  type Workout,
} from "@/lib/workouts";

const DIFFICULTY = { easy: "Easy", moderate: "Moderate", hard: "Hard" } as const;

function figure(w: Workout, u: Units): { value: string; unit: string } {
  const n = unitNames(u);
  if (w.type === "hike" || w.type === "treadmill") {
    if (w.miles) return { value: formatNumber(fromMiles(w.miles, u)), unit: n.distance };
  } else if (w.type === "weights") {
    const v = totalVolume(w.exercises);
    if (v) return { value: formatNumber(fromLb(v, u), 0), unit: `${n.weight} lifted` };
  } else if (w.floors) {
    return { value: formatNumber(w.floors, 0), unit: "floors" };
  }
  return { value: formatNumber(w.minutes, 0), unit: "minutes" };
}

function stats(w: Workout, u: Units): [string, string][] {
  const n = unitNames(u);
  const out: [string, string][] = [];
  const push = (label: string, value: string | false | 0) => {
    if (value) out.push([label, value]);
  };
  push("Time", w.minutes > 0 && formatDuration(w.minutes));
  if (w.type === "hike") {
    push("Elevation gain", w.gainFeet > 0 && `${formatNumber(fromFeet(w.gainFeet, u), 0)} ${n.height}`);
    const speed = speedMph(w.miles, w.minutes);
    push("Average speed", speed > 0 && `${formatNumber(fromMiles(speed, u))} ${n.speed}`);
    push("Difficulty", DIFFICULTY[w.difficulty]);
    push("Location", w.location);
  } else if (w.type === "treadmill") {
    const speed = speedMph(w.miles, w.minutes);
    push("Average speed", speed > 0 && `${formatNumber(fromMiles(speed, u))} ${n.speed}`);
    push("Incline", w.inclinePct > 0 && `${formatNumber(w.inclinePct)}%`);
    push("Calories", w.calories > 0 && formatNumber(w.calories, 0));
  } else if (w.type === "stairs") {
    push("Level", w.level > 0 && formatNumber(w.level, 0));
    push("Floors", w.floors > 0 && formatNumber(w.floors, 0));
    push("Steps", w.steps > 0 && formatNumber(w.steps, 0));
    push("Calories", w.calories > 0 && formatNumber(w.calories, 0));
  } else {
    push("Exercises", String(w.exercises.length));
    push("Sets", String(w.exercises.reduce((s, e) => s + e.sets.length, 0)));
  }
  return out;
}

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { workouts, units, loaded } = useStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const header = useHeader();
  const w = workouts.find((x) => x.id === id);
  const n = unitNames(units);

  if (!w) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ ...header, title: "" }} />
        {loaded ? <EmptyState title="This workout is no longer here" /> : null}
      </View>
    );
  }

  const remove = () => {
    const removed = deleteWorkout(w.id);
    if (removed) {
      toast.show({ message: "Workout deleted", action: { label: "Undo", onPress: () => restoreWorkouts([removed]) } });
    }
    router.back();
  };
  const big = figure(w, units);
  const rows = stats(w, units);
  const when = new Date(w.date).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" });

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: TYPE_LABEL[w.type] }} />
      <HeaderActions
        actions={[
          { icon: "pencil", label: "Edit", onPress: () => router.push({ pathname: "/log", params: { id: w.id } }) },
          { icon: "trash", label: "Delete", onPress: remove },
        ]}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...readable,
          paddingHorizontal: space.inset,
          paddingTop: space.inset,
          paddingBottom: insets.bottom + space.group,
        }}
      >
        <View className="px-inset">
          <Text className="text-[28px] font-bold" style={{ lineHeight: 34 }}>
            {workoutTitle(w)}
          </Text>
          <Text className="mt-inline text-[15px] text-muted-foreground">{w.sample ? `Example · ${when}` : when}</Text>
          <View className="mt-group flex-row flex-wrap items-baseline gap-stack">
            <Text
              className="font-black text-primary"
              style={{ fontSize: 80, lineHeight: 94, letterSpacing: -3, fontVariant: ["tabular-nums"] }}
            >
              {big.value}
            </Text>
            <Text className="text-[22px] font-semibold text-primary">{big.unit}</Text>
          </View>
        </View>

        {rows.length ? (
          <View className="mt-group">
            <Group>
              {rows.map(([label, value]) => (
                <Stat key={label} label={label} value={value} />
              ))}
            </Group>
          </View>
        ) : null}

        {w.type === "weights"
          ? w.exercises.map((e, i) => (
              <View key={`${e.name}-${i}`} className="mt-group">
                <Group title={e.name || "Exercise"}>
                  {e.sets.map((s, j) => (
                    <Stat
                      key={j}
                      label={`Set ${j + 1}`}
                      value={`${s.reps} × ${formatNumber(fromLb(s.lb, units))} ${n.weight}`}
                    />
                  ))}
                </Group>
              </View>
            ))
          : null}

        {w.notes ? (
          <View className="mt-group">
            <Group title="Notes">
              <Text className="p-inset text-[17px]" style={{ lineHeight: 22 }}>
                {w.notes}
              </Text>
            </Group>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
