import { Stack } from "expo-router";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useHeader } from "@/components/form";
import { Text } from "@/components/ui/Text";
import { WorkoutRow } from "@/components/workout-row";
import { readable } from "@/lib/layout";
import { useStore } from "@/lib/store";
import { space } from "@/lib/theme";
import { byMonth, RECENT_DAYS, splitRecent, type Workout } from "@/lib/workouts";

type Row =
  | { kind: "heading"; key: string; title: string }
  | { kind: "workout"; key: string; w: Workout; first: boolean; last: boolean };

export default function ArchiveScreen() {
  const { workouts, units, loaded } = useStore();
  const header = useHeader();
  const insets = useSafeAreaInsets();
  const now = new Date();

  const rows: Row[] = [];
  for (const month of byMonth(splitRecent(workouts, now).archived)) {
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
          rows.length ? (
            <Text className="ml-inset text-[13px] text-muted-foreground">
              {`Workouts older than ${RECENT_DAYS} days. They still count in Progress.`}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          loaded ? (
            <View className="mt-group items-center gap-stack px-margin">
              <Text className="text-center text-[22px] font-bold">Nothing archived yet</Text>
              <Text className="text-center text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                {`Workouts move here once they are more than ${RECENT_DAYS} days old.`}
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
