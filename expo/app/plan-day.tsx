import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, Group, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { editPlanDay, PLAN_ACTIVITIES } from "@/lib/plan";
import { setPlan, useStore } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { formatDuration, parseDuration } from "@/lib/workouts";

const LABEL: Record<(typeof PLAN_ACTIVITIES)[number], string> = {
  hike: "Hike",
  weights: "Weights",
  treadmill: "Treadmill",
  stairs: "Stairs",
  rest: "Rest",
};

type StepDraft = { key: number; name: string; detail: string };

export default function PlanDayScreen() {
  const { day } = useLocalSearchParams<{ day: string }>();
  const { plan } = useStore();
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const c = useThemeColors();
  const current = plan?.days.find((d) => d.day === day);

  const [activity, setActivity] = useState(current?.activity ?? "rest");
  const [title, setTitle] = useState(current?.title ?? "");
  const [time, setTime] = useState(current?.minutes ? formatDuration(current.minutes) : "");
  const [details, setDetails] = useState(current?.details ?? "");
  const [steps, setSteps] = useState<StepDraft[]>(() => (current?.steps ?? []).map((s, key) => ({ key, ...s })));
  const [nextKey, setNextKey] = useState(steps.length);

  if (!plan || !current) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-margin">
        <Stack.Screen options={{ ...header, title: "Edit day" }} />
        <Text className="text-center text-[15px] text-muted-foreground">This day is no longer in your plan.</Text>
      </View>
    );
  }

  const rest = activity === "rest";
  const setStep = (key: number, patch: Partial<StepDraft>) => setSteps((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)));

  const save = () => {
    const before = plan;
    setPlan(editPlanDay(plan, current.day, { activity, title, details, minutes: parseDuration(time), steps }));
    toast.show({ message: `${current.day} updated`, action: { label: "Undo", onPress: () => setPlan(before) } });
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: current.day }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}
      >
        <View className="flex-row flex-wrap gap-stack">
          {PLAN_ACTIVITIES.map((a) => (
            <Pressable
              key={a}
              accessibilityRole="button"
              accessibilityState={{ selected: activity === a }}
              onPress={() => {
                tick();
                setActivity(a);
              }}
              className={cn(
                "min-h-[44px] items-center justify-center rounded-full px-4 active:opacity-60",
                activity === a ? "bg-primary" : "bg-card",
              )}
            >
              <Text className={cn("text-[15px] font-semibold", activity === a ? "text-primary-foreground" : "text-foreground")}>
                {LABEL[a]}
              </Text>
            </Pressable>
          ))}
        </View>

        <Group footer={rest ? "A rest day has no workout. Pick an activity above to plan one." : undefined}>
          <Field label="Session" value={title} onChangeText={setTitle} placeholder={rest ? "Rest day" : "Lower body strength"} maxLength={60} />
          {rest ? null : <Field label="Time" value={time} onChangeText={setTime} placeholder="45m" keyboardType="numbers-and-punctuation" />}
          <TextInput
            accessibilityLabel="Aim of the day"
            value={details}
            onChangeText={setDetails}
            placeholder={rest ? "A note for the day, such as an easy walk" : "Aim of the session"}
            placeholderTextColor={c.mutedForeground}
            multiline
            maxLength={300}
            textAlignVertical="top"
            className="min-h-[72px] p-inset text-[17px] text-foreground"
          />
        </Group>

        {rest ? null : (
          <Group title="Workout" footer="One row per exercise or segment, with its numbers.">
            {steps.map((s, i) => (
              <View key={s.key} className="flex-row items-center pl-inset">
                <View className="flex-1 py-stack">
                  <TextInput
                    accessibilityLabel={`Step ${i + 1} name`}
                    value={s.name}
                    onChangeText={(name) => setStep(s.key, { name })}
                    placeholder="Exercise or segment"
                    placeholderTextColor={c.mutedForeground}
                    maxLength={60}
                    className="min-h-[44px] py-1 text-[17px] font-semibold text-foreground"
                  />
                  <TextInput
                    accessibilityLabel={`Step ${i + 1} details`}
                    value={s.detail}
                    onChangeText={(detail) => setStep(s.key, { detail })}
                    placeholder="Sets, reps, weight, time or distance"
                    placeholderTextColor={c.mutedForeground}
                    maxLength={200}
                    multiline
                    className="min-h-[44px] py-1 text-[15px] text-foreground"
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove step ${i + 1}`}
                  onPress={() => setSteps((list) => list.filter((x) => x.key !== s.key))}
                  className="h-[52px] w-[52px] items-center justify-center active:opacity-60"
                >
                  <SymbolView {...symbolProps("minus.circle")} size={22} tintColor={c.destructive} />
                </Pressable>
              </View>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSteps((list) => [...list, { key: nextKey, name: "", detail: "" }]);
                setNextKey(nextKey + 1);
              }}
              className="min-h-[52px] justify-center px-inset active:bg-secondary"
            >
              <Text className="text-[17px] text-primary">Add a step</Text>
            </Pressable>
          </Group>
        )}
      </ScrollView>
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable}>
          <Button tone="plan" className="min-h-[56px] rounded-card" onPress={save}>
            Save day
          </Button>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
