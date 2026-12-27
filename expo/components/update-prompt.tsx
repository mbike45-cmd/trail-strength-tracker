import Constants from "expo-constants";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { symbolProps } from "@/lib/symbols";
import { backdrop, space, useThemeColors } from "@/lib/theme";
import { storeLinks } from "@/lib/update";

import appConfig from "../app.json";

// The running config leaves the Android block out in Quick view, so app.json is the fallback.
export const links = () => storeLinks(Platform.OS, Constants.expoConfig?.android?.package ?? appConfig.expo.android.package);

/** Opens the app's store page, where the update installs and ratings are left. False when nothing could be opened. */
export async function openStore(): Promise<boolean> {
  const l = links();
  if (!l) return false;
  for (const url of [l.app, l.web]) {
    if (!url) continue;
    try {
      await Linking.openURL(url);
      return true;
    } catch {
      // No store app on this phone: try the web page next.
    }
  }
  return false;
}

/** The store button, shared by the pop-up and the "Update required" screen. Renders nothing without a store page. */
export function UpdateButton() {
  const c = useThemeColors();
  const [failed, setFailed] = useState(false);
  const l = links();
  if (!l) return null;
  return (
    <View style={styles.action}>
      <Pressable
        accessibilityRole="button"
        onPress={() => void openStore().then((ok) => setFailed(!ok))}
        style={[styles.button, { backgroundColor: c.primary }]}
      >
        <Text style={[styles.label, { color: c.primaryForeground }]}>Update now</Text>
      </Pressable>
      {failed ? (
        <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: c.mutedForeground }]}>
          Couldn't open {l.store}. Open it yourself and search for Cairn.
        </Text>
      ) : null}
    </View>
  );
}

/** Comes up by itself when a newer version is in the store; "Later" hides it until the next launch. */
export function UpdatePrompt({ visible, onDismiss }: { visible: boolean; onDismiss: () => void }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const l = links();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
      <Pressable style={styles.scrim} onPress={onDismiss} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: c.card, paddingBottom: insets.bottom + space.group }]}>
        <SymbolView {...symbolProps("square.and.arrow.down")} size={46} tintColor={c.primary} />
        <Text accessibilityRole="header" style={[styles.title, { color: c.foreground }]}>
          Update available
        </Text>
        <Text style={[styles.body, { color: c.mutedForeground }]}>
          {l
            ? `A newer version of Cairn is ready. Update now opens Cairn in ${l.store}, where you tap Update. Your workouts and meals stay on your phone.`
            : "A newer version of Cairn is ready in the app store. Your workouts and meals stay on your phone."}
        </Text>
        <UpdateButton />
        <Pressable accessibilityRole="button" onPress={onDismiss} style={styles.later}>
          <Text style={[styles.label, { color: c.primary }]}>{l ? "Later" : "OK"}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: backdrop },
  sheet: { alignItems: "center", gap: space.item, padding: space.group, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  title: { fontSize: 22, fontWeight: "700", textAlign: "center" },
  body: { fontSize: 17, lineHeight: 22, textAlign: "center", marginBottom: space.item },
  action: { alignSelf: "stretch", gap: space.item },
  button: { alignSelf: "stretch", minHeight: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  later: { alignSelf: "stretch", minHeight: 44, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 17, fontWeight: "600" },
  hint: { fontSize: 15, textAlign: "center" },
});
