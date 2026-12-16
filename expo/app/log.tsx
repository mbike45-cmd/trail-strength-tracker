import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, Group, Stat, useHeader } from "@/components/form";
import { DateField, SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { COMMON_EXERCISES, exerciseGuide } from "@/lib/exercises";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { newId, saveWorkout, useStore } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import {
  CURL_KINDS,
  CURL_NAME,
  curlKind,
  exerciseNames,
  formatDuration,
  formatNumber,
  fromFeet,
  fromLb,
  fromMiles,
  lastSetsFor,
  parseDuration,
  parseNumber,
  speedMph,
  toFeet,
  toLb,
  toMiles,
  TYPE_LABEL,
  unitNames,
  type Difficulty,
  type Units,
  type Workout,
  type WorkoutType,
} from "@/lib/workouts";

type SetDraft = { key: string; reps: string; weight: string };
type ExerciseDraft = { key: string; name: string; sets: SetDraft[] };
type Draft = {
  type: WorkoutType;
  date: Date;
  time: string;
  notes: string;
  trail: string;
  location: string;
  distance: string;
  gain: string;
  difficulty: Difficulty;
  name: string;
  exercises: ExerciseDraft[];
  incline: string;
  calories: string;
  level: string;
  floors: string;
  steps: string;
};

const TYPES: { label: string; value: WorkoutType }[] = [
  { label: "Hike", value: "hike" },
  { label: "Weights", value: "weights" },
  { label: "Treadmill", value: "treadmill" },
  { label: "Stairs", value: "stairs" },
];
const LEVELS: { label: string; value: Difficulty }[] = [
  { label: "Easy", value: "easy" },
  { label: "Moderate", value: "moderate" },
  { label: "Hard", value: "hard" },
];

// A stored number as the text of its field: empty when nothing was entered.
const text = (n: number, digits = 2) => (n ? formatNumber(n, digits).replace(/,/g, "") : "");
const emptySet = (): SetDraft => ({ key: newId(), reps: "", weight: "" });
const emptyExercise = (): ExerciseDraft => ({ key: newId(), name: "", sets: [emptySet()] });

function draftFrom(w: Workout | undefined, type: WorkoutType, u: Units): Draft {
  const d: Draft = {
    type: w?.type ?? type,
    date: w ? new Date(w.date) : new Date(),
    time: w?.minutes ? formatDuration(w.minutes) : "",
    notes: w?.notes ?? "",
    trail: "", location: "", distance: "", gain: "", difficulty: "moderate",
    name: "", exercises: [emptyExercise()],
    incline: "", calories: "", level: "", floors: "", steps: "",
  };
  if (!w) return d;
  if (w.type === "hike") {
    Object.assign(d, { trail: w.trail, location: w.location, distance: text(fromMiles(w.miles, u)), gain: text(fromFeet(w.gainFeet, u), 0), difficulty: w.difficulty });
  } else if (w.type === "weights") {
    d.name = w.name;
    d.exercises = w.exercises.map((e) => ({
      key: newId(),
      name: e.name,
      sets: e.sets.map((s) => ({ key: newId(), reps: text(s.reps, 0), weight: text(fromLb(s.lb, u), 1) })),
    }));
  } else if (w.type === "treadmill") {
    Object.assign(d, { distance: text(fromMiles(w.miles, u)), incline: text(w.inclinePct, 1), calories: text(w.calories, 0) });
  } else {
    Object.assign(d, { level: text(w.level, 0), floors: text(w.floors, 0), steps: text(w.steps, 0), calories: text(w.calories, 0) });
  }
  return d;
}

/** The workout a draft describes, or the one thing still missing, in plain words. */
function build(d: Draft, u: Units, existing: Workout | undefined): Workout | string {
  const base = { id: existing?.id ?? newId(), date: d.date.toISOString(), minutes: parseDuration(d.time), notes: d.notes.trim() };
  const miles = toMiles(parseNumber(d.distance), u);
  if (d.type === "hike") {
    if (!miles && !base.minutes) return "Add the distance or the time you hiked.";
    return { ...base, type: "hike", trail: d.trail.trim(), location: d.location.trim(), miles, gainFeet: toFeet(parseNumber(d.gain), u), difficulty: d.difficulty };
  }
  if (d.type === "weights") {
    const exercises = d.exercises
      .filter((e) => e.name.trim())
      .map((e) => ({
        name: e.name.trim(),
        sets: e.sets.filter((s) => parseNumber(s.reps)).map((s) => ({ reps: Math.round(parseNumber(s.reps)), lb: toLb(parseNumber(s.weight), u) })),
      }));
    if (!exercises.length) return "Name at least one exercise.";
    if (exercises.some((e) => !e.sets.length)) return "Add the reps for each exercise.";
    return { ...base, type: "weights", name: d.name.trim(), exercises };
  }
  if (d.type === "treadmill") {
    if (!miles && !base.minutes) return "Add the distance or the time you ran.";
    return { ...base, type: "treadmill", miles, inclinePct: parseNumber(d.incline), calories: parseNumber(d.calories) };
  }
  if (!base.minutes && !parseNumber(d.floors)) return "Add the time or the floors you climbed.";
  return { ...base, type: "stairs", level: parseNumber(d.level), floors: parseNumber(d.floors), steps: parseNumber(d.steps), calories: parseNumber(d.calories) };
}

export default function LogScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { loaded, workouts } = useStore();
  const header = useHeader();
  const existing = id ? workouts.find((w) => w.id === id) : undefined;
  return (
    <>
      <Stack.Screen options={{ ...header, title: id ? "Edit workout" : "Log workout" }} />
      {loaded ? <LogForm existing={existing} /> : <View className="flex-1 bg-background" />}
    </>
  );
}

function LogForm({ existing }: { existing: Workout | undefined }) {
  const { workouts, units, lastType } = useStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const c = useThemeColors();
  const n = unitNames(units);
  const [d, setD] = useState(() => draftFrom(existing, lastType, units));
  const [problem, setProblem] = useState("");
  const set = (patch: Partial<Draft>) => {
    setD((prev) => ({ ...prev, ...patch }));
    setProblem("");
  };

  const mine = workouts.filter((w) => !w.sample);
  const minutes = parseDuration(d.time);
  // Shown beside the field once what was typed isn't already in that form: "90" reads back as 1h 30m.
  const timeHint = minutes >= 60 && formatDuration(minutes) !== d.time.trim() ? formatDuration(minutes) : "min";
  const speed = speedMph(toMiles(parseNumber(d.distance), units), minutes);

  const setExercise = (key: string, patch: Partial<ExerciseDraft>) =>
    set({ exercises: d.exercises.map((e) => (e.key === key ? { ...e, ...patch } : e)) });
  const setSet = (e: ExerciseDraft, key: string, patch: Partial<SetDraft>) =>
    setExercise(e.key, { sets: e.sets.map((s) => (s.key === key ? { ...s, ...patch } : s)) });
  const pick = (e: ExerciseDraft, name: string) => {
    tick();
    const last = lastSetsFor(mine, name);
    setExercise(e.key, {
      name,
      sets: last ? last.map((s) => ({ key: newId(), reps: text(s.reps, 0), weight: text(fromLb(s.lb, units), 1) })) : e.sets,
    });
  };
  const used = new Set(d.exercises.map((e) => e.name.trim().toLowerCase()));
  // "Curls" is always offered first; the dumbbell or curl bar choice appears once it is picked.
  // Every choice is shown; a name already logged wins over the same one in the built-in list.
  const offered = new Set<string>();
  const suggestions = ["Curls", ...exerciseNames(mine).filter((x) => !curlKind(x)), ...COMMON_EXERCISES].filter((x) => {
    const key = x.trim().toLowerCase();
    if (used.has(key) || offered.has(key)) return false;
    offered.add(key);
    return true;
  });

  const save = () => {
    const result = build(d, units, existing);
    if (typeof result === "string") {
      setProblem(result);
      return;
    }
    saveWorkout(result);
    success();
    toast.show({ message: existing ? "Changes saved" : `${TYPE_LABEL[result.type]} logged`, symbol: "checkmark.circle.fill" });
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const when = (
    <View className="min-h-[52px] justify-center px-inset">
      <DateField label="Date" value={d.date} onChange={(date) => set({ date })} />
    </View>
  );
  const time = <Field label="Time" value={d.time} onChangeText={(time) => set({ time })} placeholder="45 or 1:30" unit={timeHint} keyboardType="numbers-and-punctuation" />;
  const number = { keyboardType: "decimal-pad", placeholder: "0" } as const;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}
      >
        {existing ? null : (
          <SegmentedControl
            options={TYPES}
            value={d.type}
            onChange={(type) => {
              tick();
              set({ type });
            }}
          />
        )}

        {d.type === "hike" ? (
          <>
            <Group>
              <Field label="Trail" value={d.trail} onChangeText={(trail) => set({ trail })} placeholder="Name of the trail" autoCapitalize="words" />
              <Field label="Location" value={d.location} onChangeText={(location) => set({ location })} placeholder="Park, town or state" autoCapitalize="words" textContentType="location" />
              {when}
            </Group>
            <Group>
              <Field label="Distance" value={d.distance} onChangeText={(distance) => set({ distance })} unit={n.distance} {...number} />
              {time}
              <Field label="Elevation gain" value={d.gain} onChangeText={(gain) => set({ gain })} unit={n.height} {...number} />
            </Group>
            <View className="gap-stack">
              <Text className="ml-inset text-[13px] text-muted-foreground">Difficulty</Text>
              <SegmentedControl options={LEVELS} value={d.difficulty} onChange={(difficulty) => set({ difficulty })} />
            </View>
          </>
        ) : null}

        {d.type === "weights" ? (
          <>
            <Group>
              <Field label="Session" value={d.name} onChangeText={(name) => set({ name })} placeholder="Push day, legs…" autoCapitalize="sentences" />
              {when}
              {time}
            </Group>
            {d.exercises.map((e, i) => (
              <View key={e.key} className="gap-stack">
                <Group>
                  <View className="min-h-[52px] flex-row items-center pl-inset">
                    <TextInput
                      accessibilityLabel={`Exercise ${i + 1} name`}
                      value={e.name}
                      onChangeText={(name) => setExercise(e.key, { name })}
                      placeholder="Exercise name"
                      placeholderTextColor={c.mutedForeground}
                      autoCapitalize="sentences"
                      className="min-h-[44px] flex-1 py-2 text-[17px] font-semibold text-foreground"
                    />
                    {d.exercises.length > 1 ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${e.name || "exercise"}`}
                        onPress={() => set({ exercises: d.exercises.filter((x) => x.key !== e.key) })}
                        className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60"
                      >
                        <SymbolView {...symbolProps("xmark")} size={20} tintColor={c.mutedForeground} />
                      </Pressable>
                    ) : null}
                  </View>
                  {curlKind(e.name) ? (
                    <View className="min-h-[52px] justify-center px-inset py-2">
                      <SegmentedControl options={CURL_KINDS} value={curlKind(e.name)!} onChange={(kind) => pick(e, CURL_NAME[kind])} />
                    </View>
                  ) : null}
                  {exerciseGuide(e.name) ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`See an example of ${e.name.trim()}`}
                      onPress={() => router.push({ pathname: "/exercise", params: { name: e.name.trim() } })}
                      className="min-h-[52px] flex-row items-center gap-item px-inset active:bg-secondary"
                    >
                      <SymbolView {...symbolProps("info.circle")} size={20} tintColor={c.primary} />
                      <Text className="flex-1 text-[17px] text-primary">See an example</Text>
                      <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />
                    </Pressable>
                  ) : null}
                  {e.sets.map((s, j) => (
                    <View key={s.key} className="min-h-[52px] flex-row items-center gap-stack pl-inset">
                      <Text className="flex-1 text-[17px]">Set {j + 1}</Text>
                      <TextInput
                        accessibilityLabel={`Set ${j + 1} reps`}
                        value={s.reps}
                        onChangeText={(reps) => setSet(e, s.key, { reps })}
                        placeholder="0"
                        placeholderTextColor={c.mutedForeground}
                        keyboardType="number-pad"
                        className="min-h-[44px] w-[56px] rounded-control bg-input py-2 text-center text-[17px] text-foreground"
                      />
                      <Text className="text-[15px] text-muted-foreground">reps ×</Text>
                      <TextInput
                        accessibilityLabel={`Set ${j + 1} weight`}
                        value={s.weight}
                        onChangeText={(weight) => setSet(e, s.key, { weight })}
                        placeholder="0"
                        placeholderTextColor={c.mutedForeground}
                        keyboardType="decimal-pad"
                        className="min-h-[44px] w-[72px] rounded-control bg-input py-2 text-center text-[17px] text-foreground"
                      />
                      <Text className="text-[15px] text-muted-foreground">{n.weight}</Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove set ${j + 1}`}
                        disabled={e.sets.length === 1}
                        onPress={() => setExercise(e.key, { sets: e.sets.filter((x) => x.key !== s.key) })}
                        className="min-h-[48px] min-w-[48px] items-center justify-center active:opacity-60"
                      >
                        {e.sets.length > 1 ? <SymbolView {...symbolProps("minus.circle")} size={22} tintColor={c.mutedForeground} /> : null}
                      </Pressable>
                    </View>
                  ))}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      tick();
                      const last = e.sets[e.sets.length - 1];
                      // The next set starts from the one before it.
                      setExercise(e.key, { sets: [...e.sets, { key: newId(), reps: last?.reps ?? "", weight: last?.weight ?? "" }] });
                    }}
                    className="min-h-[52px] justify-center px-inset active:bg-secondary"
                  >
                    <Text className="text-[17px] text-primary">Add set</Text>
                  </Pressable>
                </Group>
                {e.name.trim() ? null : (
                  <View className="flex-row flex-wrap gap-stack">
                    {suggestions.map((name) => (
                      <Pressable
                        key={name}
                        accessibilityRole="button"
                        onPress={() => pick(e, name === "Curls" ? CURL_NAME.dumbbell : name)}
                        className="min-h-[44px] justify-center rounded-full bg-secondary px-inset active:opacity-70"
                      >
                        <Text className="text-[15px]">{name}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            ))}
            <Button tone="workout" variant="tinted" onPress={() => set({ exercises: [...d.exercises, emptyExercise()] })}>
              Add exercise
            </Button>
          </>
        ) : null}

        {d.type === "treadmill" ? (
          <>
            <Group>
              {when}
              <Field label="Distance" value={d.distance} onChangeText={(distance) => set({ distance })} unit={n.distance} {...number} />
              {time}
              {speed ? <Stat label="Average speed" value={`${formatNumber(fromMiles(speed, units))} ${n.speed}`} /> : null}
            </Group>
            <Group>
              <Field label="Incline" value={d.incline} onChangeText={(incline) => set({ incline })} unit="%" {...number} />
              <Field label="Calories" value={d.calories} onChangeText={(calories) => set({ calories })} unit="kcal" {...number} />
            </Group>
          </>
        ) : null}

        {d.type === "stairs" ? (
          <>
            <Group>
              {when}
              {time}
              <Field label="Level" value={d.level} onChangeText={(level) => set({ level })} {...number} keyboardType="number-pad" />
            </Group>
            <Group>
              <Field label="Floors" value={d.floors} onChangeText={(floors) => set({ floors })} {...number} keyboardType="number-pad" />
              <Field label="Steps" value={d.steps} onChangeText={(steps) => set({ steps })} {...number} keyboardType="number-pad" />
              <Field label="Calories" value={d.calories} onChangeText={(calories) => set({ calories })} unit="kcal" {...number} />
            </Group>
          </>
        ) : null}

        <Group title="Notes">
          <TextInput
            accessibilityLabel="Notes"
            value={d.notes}
            onChangeText={(notes) => set({ notes })}
            placeholder="How it went, the weather, what to change"
            placeholderTextColor={c.mutedForeground}
            multiline
            textAlignVertical="top"
            className="min-h-[96px] p-inset text-[17px] text-foreground"
          />
        </Group>
      </ScrollView>
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable} className="gap-stack">
          {problem ? <Text className="text-center text-[15px] text-destructive">{problem}</Text> : null}
          <Button tone="workout" className="min-h-[56px] rounded-card" onPress={save}>
            {existing ? "Save changes" : `Save ${TYPE_LABEL[d.type].toLowerCase()}`}
          </Button>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
