import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { healthAvailable, importFromHealth } from "@/lib/healthImport";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

export default function ImportScreen() {
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const run = async () => {
    setBusy(true);
    setMessage("");
    const result = await importFromHealth(30);
    setBusy(false);
    if ("problem" in result) {
      setMessage(result.problem);
    } else if (result.added === 0) {
      setMessage("Nothing new in the last 30 days. In Samsung Health, check that syncing with Health Connect is turned on.");
    } else {
      toast.show({ message: `${result.added} ${result.added === 1 ? "workout" : "workouts"} added`, symbol: "checkmark.circle.fill" });
      router.back();
    }
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Samsung Health" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, padding: space.margin, paddingBottom: space.group, gap: space.item }}
      >
        <Text className="text-[28px] font-bold" style={{ lineHeight: 34 }}>
          Bring in your last 30 days
        </Text>
        <Text className="text-[17px] text-muted-foreground" style={{ lineHeight: 22 }}>
          Cairn reads hikes, treadmill runs, stair climbing and strength sessions that Samsung Health shares through
          Health Connect. It only reads them, and nothing leaves your phone.
        </Text>
        <Text className="text-[17px] text-muted-foreground" style={{ lineHeight: 22 }}>
          Strength sessions arrive with their date and time; add the exercises, reps and weights yourself.
        </Text>
      </ScrollView>
      <View className="px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable} className="gap-stack">
          {healthAvailable ? null : (
            <Text className="text-center text-[15px] text-muted-foreground">
              Importing works in the Android app on your phone.
            </Text>
          )}
          {message ? <Text className="text-center text-[15px] text-foreground">{message}</Text> : null}
          <Button tone="workout" className="min-h-[56px] rounded-card" disabled={!healthAvailable || busy} style={{ opacity: !healthAvailable || busy ? 0.5 : 1 }} onPress={run}>
            {busy ? "Reading your workouts…" : "Import workouts"}
          </Button>
        </View>
      </View>
    </View>
  );
}
