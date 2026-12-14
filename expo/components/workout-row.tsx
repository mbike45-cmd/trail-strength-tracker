import { Link } from "expo-router";
import { Pressable, View } from "react-native";

import { WorkoutIcon } from "@/components/form";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/utils";
import { dayLabel, workoutSummary, workoutTitle, type Units, type Workout } from "@/lib/workouts";

type Props = { workout: Workout; units: Units; now: Date; first: boolean; last: boolean };

/** One logged workout in a grouped list; opens its details. */
export function WorkoutRow({ workout, units, now, first, last }: Props) {
  return (
    <Link href={{ pathname: "/workout/[id]", params: { id: workout.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        className={cn("bg-card active:bg-secondary", first && "rounded-t-card", last && "rounded-b-card")}
      >
        <View className="min-h-[68px] flex-row items-center gap-item px-inset py-item">
          <WorkoutIcon type={workout.type} />
          <View className="flex-1">
            <Text className="text-[17px] font-semibold">{workoutTitle(workout)}</Text>
            <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
              {workoutSummary(workout, units)}
            </Text>
          </View>
          <Text className="text-[13px] text-muted-foreground">{dayLabel(new Date(workout.date), now)}</Text>
        </View>
        {last ? null : <View className="ml-[68px] h-hairline bg-border" />}
      </Pressable>
    </Link>
  );
}
