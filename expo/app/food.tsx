import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { Field, Group, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getFoodAccount, shareFood } from "@/lib/food-share";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { cleanBarcode, findSavedFood, savedAsFood, shareProblem, type SavedFood } from "@/lib/meals";
import { deleteFood, newId, saveFood, useStore } from "@/lib/store";
import { space } from "@/lib/theme";
import { formatNumber, parseNumber } from "@/lib/workouts";

type Draft = { name: string; brand: string; serving: string; barcode: string; calories: string; protein: string; carbs: string; fat: string };

const text = (n: number, digits = 1) => (n ? formatNumber(n, digits).replace(/,/g, "") : "");

const SHARE_PROBLEM = {
  signin: "Open Food Facts didn't accept that username and password. Check them and try again.",
  exists: "Open Food Facts already has a food with this barcode, so nothing was sent. Scan it to use theirs.",
  offline: "Open Food Facts didn't answer. Check your connection and try again.",
  refused: "Open Food Facts didn't save it. Try again later.",
} as const;

export default function FoodScreen() {
  const { id, barcode, log } = useLocalSearchParams<{ id?: string; barcode?: string; log?: string }>();
  const { loaded, myFoods } = useStore();
  const header = useHeader();
  const existing = id ? myFoods.find((f) => f.id === id) : undefined;
  return (
    <>
      <Stack.Screen options={{ ...header, title: id ? "Edit food" : "Add a food" }} />
      {loaded ? <FoodForm existing={existing} barcode={barcode} logAfter={log === "1"} /> : <View className="flex-1 bg-background" />}
    </>
  );
}

function FoodForm({ existing, barcode, logAfter }: { existing: SavedFood | undefined; barcode: string | undefined; logAfter: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const { myFoods } = useStore();
  const [d, setD] = useState<Draft>(() => ({
    name: existing?.name ?? "",
    brand: existing?.brand ?? "",
    serving: existing?.serving ?? "",
    barcode: existing?.barcode ?? barcode ?? "",
    calories: text(existing?.per.calories ?? 0, 0),
    protein: text(existing?.per.protein ?? 0),
    carbs: text(existing?.per.carbs ?? 0),
    fat: text(existing?.per.fat ?? 0),
  }));
  const [problem, setProblem] = useState("");
  const [share, setShare] = useState<{ step: "idle" | "confirm" | "sending"; problem: string }>({ step: "idle", problem: "" });
  const set = (patch: Partial<Draft>) => {
    setD((prev) => ({ ...prev, ...patch }));
    setProblem("");
    setShare({ step: "idle", problem: "" });
  };
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/foods");
  };

  /** The food as typed, saved; undefined (with the reason shown) when it can't be. */
  const store = (): SavedFood | undefined => {
    const name = d.name.trim();
    if (!name) {
      setProblem("Give the food a name.");
      return undefined;
    }
    const code = cleanBarcode(d.barcode);
    if (d.barcode.trim() && !code) {
      setProblem("A barcode is the 8 to 14 digits printed under the bars. Leave it empty for homemade food.");
      return undefined;
    }
    const other = code ? findSavedFood(myFoods, code) : undefined;
    if (other && other.id !== existing?.id) {
      setProblem(`That barcode is already on "${other.name}" in your foods.`);
      return undefined;
    }
    const food: SavedFood = {
      id: existing?.id ?? newId(),
      name,
      brand: d.brand.trim() || undefined,
      barcode: code || undefined,
      serving: d.serving.trim(),
      per: { calories: Math.round(parseNumber(d.calories)), protein: parseNumber(d.protein), carbs: parseNumber(d.carbs), fat: parseNumber(d.fat) },
      sharedAt: existing?.sharedAt,
    };
    saveFood(food);
    return food;
  };

  const save = () => {
    const food = store();
    if (!food) return;
    success();
    toast.show({ message: existing ? "Changes saved" : "Added to your foods", symbol: "checkmark.circle.fill" });
    if (logAfter) router.replace({ pathname: "/meal", params: { food: JSON.stringify(savedAsFood(food)) } });
    else leave();
  };

  const remove = () => {
    if (!existing) return;
    deleteFood(existing.id);
    toast.show({ message: "Food deleted", action: { label: "Undo", onPress: () => saveFood(existing) } });
    leave();
  };

  // Sharing is public and can't be taken back from here, so it is asked for, then confirmed on its own.
  const askToShare = async () => {
    const food = store();
    if (!food) return;
    const why = shareProblem(food);
    if (why) {
      setShare({ step: "idle", problem: why });
      return;
    }
    if (!(await getFoodAccount())) {
      router.push("/food-account");
      return;
    }
    setShare({ step: "confirm", problem: "" });
  };

  const sendShare = async () => {
    const food = store();
    const account = await getFoodAccount();
    if (!food || !account) return;
    setShare({ step: "sending", problem: "" });
    const result = await shareFood(food, account);
    if (result.ok) {
      saveFood({ ...food, sharedAt: new Date().toISOString() });
      success();
      toast.show({ message: "Shared with Open Food Facts", symbol: "checkmark.circle.fill" });
      setShare({ step: "idle", problem: "" });
    } else {
      setShare({ step: "idle", problem: SHARE_PROBLEM[result.problem] });
    }
  };

  const number = { keyboardType: "decimal-pad", placeholder: "0" } as const;
  const shared = existing?.sharedAt;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}
      >
        <Group footer="Saved on this phone. Add the barcode and Cairn finds this food when you scan the pack.">
          <Field label="Name" value={d.name} onChangeText={(name) => set({ name })} placeholder="Grandma's chili" autoCapitalize="sentences" />
          <Field label="Brand" value={d.brand} onChangeText={(brand) => set({ brand })} placeholder="Optional" autoCapitalize="words" />
          <Field label="Barcode" value={d.barcode} onChangeText={(code) => set({ barcode: code })} placeholder="Optional" keyboardType="number-pad" />
        </Group>
        <Group title="One serving">
          <Field label="Serving" value={d.serving} onChangeText={(serving) => set({ serving })} placeholder="1 bowl, 30 g" autoCapitalize="none" />
          <Field label="Calories" value={d.calories} onChangeText={(calories) => set({ calories })} unit="cal" {...number} />
          <Field label="Protein" value={d.protein} onChangeText={(protein) => set({ protein })} unit="g" {...number} />
          <Field label="Carbs" value={d.carbs} onChangeText={(carbs) => set({ carbs })} unit="g" {...number} />
          <Field label="Fat" value={d.fat} onChangeText={(fat) => set({ fat })} unit="g" {...number} />
        </Group>
        <View className="gap-item">
          {problem ? <Text className="text-center text-[15px] text-destructive">{problem}</Text> : null}
          <Button tone="meal" className="min-h-[56px] rounded-card" onPress={save}>
            {existing ? "Save changes" : logAfter ? "Save and log it" : "Save food"}
          </Button>
          {existing ? (
            <Button variant="ghost" className="min-h-[48px] rounded-card" onPress={remove}>
              Delete food
            </Button>
          ) : null}
        </View>
        {existing ? (
          <View className="gap-item">
            <Text className="ml-inset text-[22px] font-bold">Share it publicly</Text>
            <Text className="ml-inset text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
              {shared
                ? `Sent to Open Food Facts on ${new Date(shared).toLocaleDateString()}. Changes you make here stay on this phone.`
                : "Open Food Facts is the free public database Cairn looks barcodes up in. Sharing sends this food's name, brand, barcode, serving and nutrition there under your Open Food Facts account, where anyone can see and edit it. Cairn can't take it back afterwards. Packaged foods only."}
            </Text>
            {share.problem ? <Text className="ml-inset text-[15px] text-destructive">{share.problem}</Text> : null}
            {shared ? null : share.step === "idle" ? (
              <Button variant="tinted" className="min-h-[48px] rounded-card" onPress={askToShare}>
                Share with Open Food Facts
              </Button>
            ) : (
              <>
                <Button className="min-h-[48px] rounded-card" disabled={share.step === "sending"} onPress={sendShare}>
                  {share.step === "sending" ? "Sending…" : "Yes, make it public"}
                </Button>
                <Button variant="ghost" className="min-h-[48px] rounded-card" disabled={share.step === "sending"} onPress={() => setShare({ step: "idle", problem: "" })}>
                  Not now
                </Button>
              </>
            )}
            <Button variant="ghost" className="min-h-[48px] rounded-card" onPress={() => router.push("/food-account")}>
              Open Food Facts account
            </Button>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
