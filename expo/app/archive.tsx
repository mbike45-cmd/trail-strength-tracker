import { Stack } from "expo-router";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, useHeader } from "@/components/form";
import { Stepper } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { WorkoutRow } from "@/components/workout-row";
import { readable } from "@/lib/layout";
import { setRecentDays, useStore } from "@/lib/store";
import { space } from "@/lib/theme";
import { byMonth, MAX_RECENT_DAYS, MIN_RECENT_DAYS, recentDaysOf, splitRecent, type Workout } from "@/lib/workouts";

type Row =
  | { kind: "heading"; key: string; title: string }
  | { kind: "workout"; key: string; w: Workout; first: boolean; last: boolean };

export default function ArchiveScreen() {
  const { workouts, units, loaded, recentDays } = useStore();
  const days = recentDaysOf(recentDays);
  const header = useHeader();
  const insets = useSafeAreaInsets();
  const now = new Date();

  const rows: Row[] = [];
  for (const month of byMonth(splitRecent(workouts, now, days).archived)) {
    rows.push({ kind: "heading", key: month.key, title: month.title });
    month.workouts.forEach((w, i) =>
      rows.push({ kind: "workout", key: w.id, w, first: i === 0, last: i === month.workouts.length - 1 }),
    );
  }

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Archive" }} />
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...readable,
          paddingHorizontal: space.inset,
          paddingTop: space.inset,
          paddingBottom: insets.bottom + space.group,
        }}
        ListHeaderComponent={
          <Group
            footer={`Workouts older than ${days === 1 ? "today" : `${days} days`} move here by themselves. They still count in Progress.`}
          >
            <View className="min-h-[52px] justify-center px-inset py-stack">
              <Stepper
                label="Keep in Recent"
                value={days}
                min={MIN_RECENT_DAYS}
                max={MAX_RECENT_DAYS}
                onChange={setRecentDays}
                format={(n) => `${n} ${n === 1 ? "day" : "days"}`}
              />
            </View>
          </Group>
        }
        ListEmptyComponent={
          loaded ? (
            <View className="mt-group items-center gap-stack px-margin">
              <Text className="text-center text-[22px] font-bold">Nothing archived yet</Text>
              <Text className="text-center text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                {`None of your workouts are older than ${days === 1 ? "today" : `${days} days`}.`}
              </Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) =>
          item.kind === "heading" ? (
            <Text className="mb-stack ml-inset mt-group text-[17px] font-semibold">{item.title}</Text>
          ) : (
            <WorkoutRow workout={item.w} units={units} now={now} first={item.first} last={item.last} />
          )
        }
      />
    </View>
  );
}
