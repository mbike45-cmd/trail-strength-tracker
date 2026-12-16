import { Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, useHeader } from "@/components/form";
import { Text } from "@/components/ui/Text";
import { exerciseGuide } from "@/lib/exercises";
import { readable } from "@/lib/layout";
import { space, useTone } from "@/lib/theme";

export default function ExerciseScreen() {
  const { name = "" } = useLocalSearchParams<{ name?: string }>();
  const header = useHeader();
  const insets = useSafeAreaInsets();
  const tone = useTone("workout");
  const guide = exerciseGuide(name);

  if (!guide) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-margin">
        <Stack.Screen options={{ ...header, title: "Example" }} />
        <Text className="text-center text-[15px] text-muted-foreground">There is no example for this exercise yet.</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Example" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group, gap: space.group }}
      >
        <View className="gap-inline px-inset">
          <Text accessibilityRole="header" className="text-[28px] font-bold" style={{ lineHeight: 34, letterSpacing: -0.4 }}>
            {name.trim()}
          </Text>
          <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
            {`Works: ${guide.muscles}`}
          </Text>
        </View>

        <Group title="Getting set">
          <View className="px-inset py-item">
            <Text className="text-[17px]" style={{ lineHeight: 22 }}>
              {guide.setup}
            </Text>
          </View>
        </Group>

        <Group title="Each rep">
          {guide.steps.map((step, i) => (
            <View key={i} accessible accessibilityLabel={`Step ${i + 1}. ${step}`} className="flex-row gap-item px-inset py-item">
              <Text className="w-[24px] text-[17px] font-bold" style={{ lineHeight: 22, color: tone.text, fontVariant: ["tabular-nums"] }}>
                {i + 1}
              </Text>
              <Text className="flex-1 text-[17px]" style={{ lineHeight: 22 }}>
                {step}
              </Text>
            </View>
          ))}
        </Group>

        <Group title="Keep in mind" footer="A general guide, not personal coaching. Start with a light weight, and stop if something hurts.">
          <View className="px-inset py-item">
            <Text className="text-[17px]" style={{ lineHeight: 22 }}>
              {guide.tip}
            </Text>
          </View>
        </Group>
      </ScrollView>
    </View>
  );
}
