import { Stack, useRouter } from "expo-router";
import { Linking, Pressable, ScrollView, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, Stat, useHeader } from "@/components/form";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { links, openStore } from "@/components/update-prompt";
import { usePro } from "@/lib/billing";
import { readable } from "@/lib/layout";
import { appVersion } from "@/lib/lovable-api";
import { space } from "@/lib/theme";
import { PRIVACY_URL, shareMessage } from "@/lib/update";

function Row({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="min-h-[52px] justify-center px-inset active:bg-secondary">
      <Text className="text-[17px] text-primary">{label}</Text>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const header = useHeader();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const router = useRouter();
  const store = links();
  const { pro } = usePro();

  const rate = async () => {
    if (!(await openStore())) toast.show({ message: `Couldn't open ${store?.store ?? "the store"}. Open it yourself and search for Cairn.` });
  };

  const share = async () => {
    if (!store) return;
    try {
      await Share.share({ message: shareMessage(store.web) });
    } catch {
      toast.show({ message: "Sharing isn't available here. It works in the app on your phone." });
    }
  };

  const privacy = async () => {
    try {
      await Linking.openURL(PRIVACY_URL);
    } catch {
      toast.show({ message: "Couldn't open the privacy policy. Check your connection and try again." });
    }
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Settings" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group, gap: space.group }}
      >
        <Group>
          <Row label={pro ? "Cairn Pro" : "Go Pro"} onPress={() => router.push("/pro")} />
          {store ? <Row label="Rate the app" onPress={() => void rate()} /> : null}
          {store ? <Row label="Share" onPress={() => void share()} /> : null}
          <Row label="Privacy policy" onPress={() => void privacy()} />
          <Row label="View walkthrough again" onPress={() => router.push("/walkthrough")} />
        </Group>
        <Group title="About">
          <Stat label="Cairn" value={`Version ${appVersion().replace(/\+(.+)$/, " ($1)")}`} />
        </Group>
      </ScrollView>
    </View>
  );
}
