import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { SymbolView } from "expo-symbols";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, useHeader, WorkoutIcon } from "@/components/form";
import { HeaderActions, Stepper } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ApiError, suggestTrainingWeek } from "@/lib/api.gen";
import { usePro } from "@/lib/billing";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { historyForPlan, type PlanDay } from "@/lib/plan";
import { FREE_PLAN_DAYS, nextFreePlan } from "@/lib/pro";
import { markFreePlan, setGoal, setPlan, useStore } from "@/lib/store";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { formatDuration, type WorkoutType } from "@/lib/workouts";

const KINDS: readonly string[] = ["hike", "weights", "treadmill", "stairs"];
const isKind = (activity: string): activity is WorkoutType => KINDS.includes(activity);

function problemFor(error: unknown): string {
  if (error instanceof BackendUnavailableError) return "Planning isn't available in this preview.";
  if (error instanceof ApiError) {
    if (error.status === 401) return "Sign in again to get your plan.";
    if (error.status === 402) return "The app's AI allowance has run out, so no plan could be made.";
    if (error.status === 429) return "Too many requests right now. Try again in a minute.";
  }
  return "Your plan couldn't be made. Check your connection and try again.";
}

function DayRow({ d, onEdit }: { d: PlanDay; onEdit: () => void }) {
  const c = useThemeColors();
  const rest = !isKind(d.activity);
  const steps = d.steps ?? [];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${d.day}: ${d.title}`}
      onPress={onEdit}
      className="flex-row gap-item px-inset py-item active:bg-secondary"
    >
      {isKind(d.activity) ? <WorkoutIcon type={d.activity} /> : <View className="h-[40px] w-[40px] rounded-full bg-secondary" />}
      <View className="flex-1">
        <View className="flex-row items-baseline gap-stack">
          <Text className="flex-1 text-[17px] font-semibold">{d.day}</Text>
          {d.minutes > 0 ? <Text className="text-[15px] text-muted-foreground">{formatDuration(d.minutes)}</Text> : null}
        </View>
        <Text className={rest ? "text-[15px] text-muted-foreground" : "text-[15px] text-primary"}>{d.title}</Text>
        {d.details ? (
          <Text className="mt-inline text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
            {d.details}
          </Text>
        ) : null}
        {steps.length ? (
          <View className="mt-item gap-stack">
            {steps.map((step, i) => (
              <View key={`${i}-${step.name}`}>
                <Text className="text-[15px] font-semibold" style={{ lineHeight: 20 }}>
                  {step.name}
                </Text>
                {step.detail ? (
                  <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                    {step.detail}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View className="justify-center">
        <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={c.mutedForeground} />
      </View>
    </Pressable>
  );
}

export default function PlanScreen() {
  const store = useStore();
  const { session, loading } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const header = useHeader();
  const c = useThemeColors();
  const toast = useToast();
  const { locked } = usePro();
  const nextFree = locked ? nextFreePlan(store.freePlanAt, new Date()) : null;
  const [goal, setGoalText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const goalText = goal ?? store.goal;
  const shared = historyForPlan(store.workouts, store.units, new Date());
  const plan = store.plan;

  const run = async () => {
    const trimmed = goalText.trim();
    if (trimmed.length < 3) {
      setProblem("Say what you're training for first.");
      return;
    }
    setGoal(trimmed, store.daysPerWeek);
    // Without Pro, one new week in FREE_PLAN_DAYS days.
    if (nextFree) {
      router.push("/pro");
      return;
    }
    if (!session) {
      router.push("/sign-in");
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      const week = await suggestTrainingWeek({ goal: trimmed, daysPerWeek: store.daysPerWeek, units: store.units, workouts: shared });
      const previous = store.plan;
      setPlan({ ...week, goal: trimmed, createdAt: new Date().toISOString() });
      if (locked) markFreePlan(new Date());
      success();
      // A new week replaces the old one and any edits made to it, so it can be brought back.
      if (previous) toast.show({ message: "New week ready", action: { label: "Undo", onPress: () => setPlan(previous) } });
    } catch (error) {
      setProblem(problemFor(error));
    } finally {
      setBusy(false);
    }
  };

  const sharing = shared.length
    ? `Cairn sends this goal and your last ${shared.length} ${shared.length === 1 ? "workout" : "workouts"} (4 weeks, without your notes) to an AI model to write the week.`
    : "Cairn sends this goal to an AI model to write the week. Log a few workouts and the plan will build on them.";

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: "Plan my week" }} />
      <HeaderActions actions={[{ icon: "person.circle", label: "Account", onPress: () => router.push("/account") }]} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}
      >
        <Group title="Your goal" footer={sharing}>
          <TextInput
            accessibilityLabel="Your goal"
            value={goalText}
            onChangeText={(t) => {
              setGoalText(t);
              setProblem("");
            }}
            placeholder="Hike a 10-mile trail by spring and keep my strength up"
            placeholderTextColor={c.mutedForeground}
            multiline
            maxLength={300}
            textAlignVertical="top"
            className="min-h-[96px] p-inset text-[17px] text-foreground"
          />
          <View className="min-h-[52px] justify-center px-inset py-stack">
            <Stepper
              label="Training days"
              value={store.daysPerWeek}
              min={1}
              max={7}
              onChange={(n) => setGoal(goalText.trim(), n)}
              format={(n) => `${n} a week`}
            />
          </View>
        </Group>

        {busy ? (
          <View accessibilityLabel="Writing your week" accessible className="gap-stack">
            <Text className="ml-inset text-[15px] text-muted-foreground">
              Writing your week. This can take up to a minute.
            </Text>
            <View className="gap-item rounded-card bg-card p-inset">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <View key={i} className="flex-row items-center gap-item">
                  <View className="h-[40px] w-[40px] rounded-full bg-muted" />
                  <View className="flex-1 gap-stack">
                    <View className="h-[14px] w-1/3 rounded-full bg-muted" />
                    <View className="h-[12px] w-4/5 rounded-full bg-muted" />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : plan ? (
          <View className="gap-item">
            <View className="px-inset">
              <Text className="text-[22px] font-bold">Your week</Text>
              <Text className="mt-inline text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                {plan.overview}
              </Text>
            </View>
            <Group footer="Tap a day to change it. A suggestion, not medical advice.">
              {plan.days.map((d) => (
                <DayRow key={d.day} d={d} onEdit={() => router.push({ pathname: "/plan-day", params: { day: d.day } })} />
              ))}
            </Group>
          </View>
        ) : null}
      </ScrollView>
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable} className="gap-stack">
          {problem ? <Text className="text-center text-[15px] text-destructive">{problem}</Text> : null}
          {!problem && nextFree ? (
            <Text className="text-center text-[13px] text-muted-foreground">
              {`Your next free week is on ${nextFree.toLocaleDateString(undefined, { month: "long", day: "numeric" })}. Cairn Pro has no limit.`}
            </Text>
          ) : !problem && !loading && !session ? (
            <Text className="text-center text-[13px] text-muted-foreground">You'll sign in first. Logging workouts never needs an account.</Text>
          ) : !problem && locked ? (
            <Text className="text-center text-[13px] text-muted-foreground">{`Free: one new week every ${FREE_PLAN_DAYS} days. Cairn Pro has no limit.`}</Text>
          ) : null}
          <Button tone="plan" className="min-h-[56px] rounded-card" disabled={busy || loading} style={{ opacity: busy ? 0.5 : 1 }} onPress={run}>
            {busy ? "Writing your week…" : plan ? "Suggest a new week" : "Suggest my week"}
          </Button>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
