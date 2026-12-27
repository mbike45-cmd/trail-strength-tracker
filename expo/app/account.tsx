import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, Stat, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { links, openStore } from "@/components/update-prompt";
import { deleteAccount } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { signOut, useSession } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";
import { shareMessage } from "@/lib/update";

const PRIVACY = [
  "Your workouts and meals are stored on this phone and are not uploaded.",
  "Foods you add to My foods stay on this phone. One is sent to Open Food Facts, a public food database, only when you tap to share it, under your own Open Food Facts account; that account's username and password are kept on this phone.",
  "When you scan a barcode, only the barcode number is sent to Open Food Facts, a public food database, to look the food up. When you tap Look up nutrition on a meal, only the food name you typed is sent there.",
  "If you create an account, Cairn keeps your email address so you can sign in.",
  "When you ask for a training week, your goal and a short summary of your last four weeks of workouts (without your notes) are sent to an AI model to write it. Cairn does not store them.",
  "When you ask for a week of meal ideas, the foods you ticked, what you are looking for (such as high protein, low carb or mainly vegetarian), your calorie target and anything you asked to leave out are sent to an AI model to write it. The meals you logged are not sent.",
  "When you open the recipe for a suggested meal, that meal's name, amounts, calories and protein and your leave-out line are sent to an AI model to write it. The recipe is then kept on this phone.",
  "Samsung Health data is only read on this phone: your workouts when you import them, and your daily step totals once you turn on Steps. It is never uploaded.",
  "Deleting your account removes your email address from Cairn straight away.",
];

export default function AccountScreen() {
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { session, loading } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const store = links();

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

  const remove = async () => {
    setBusy(true);
    setProblem("");
    try {
      await deleteAccount();
      await signOut();
      toast.show({ message: "Account deleted" });
      router.back();
    } catch {
      setProblem("Your account couldn't be deleted. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Account" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group, gap: space.group }}
      >
        {loading ? null : session ? (
          <>
            <Group>
              <Stat label="Signed in as" value={session.user.email ?? ""} />
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/change-password")}
                className="min-h-[52px] justify-center px-inset active:bg-secondary"
              >
                <Text className="text-[17px] text-primary">Change password</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  void signOut();
                  router.back();
                }}
                className="min-h-[52px] justify-center px-inset active:bg-secondary"
              >
                <Text className="text-[17px] text-primary">Sign out</Text>
              </Pressable>
            </Group>
            {confirming ? (
              <View className="gap-item">
                <Text className="px-inset text-[15px] text-foreground" style={{ lineHeight: 20 }}>
                  This removes your account for good. Your workouts and meals stay on this phone.
                </Text>
                {problem ? <Text className="px-inset text-[15px] text-destructive">{problem}</Text> : null}
                <Button className="bg-destructive active:bg-destructive/90" disabled={busy} style={{ opacity: busy ? 0.5 : 1 }} onPress={remove}>
                  {busy ? "Deleting…" : "Delete for good"}
                </Button>
                <Button variant="ghost" disabled={busy} onPress={() => setConfirming(false)}>
                  Keep my account
                </Button>
              </View>
            ) : (
              <Group>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setConfirming(true)}
                  className="min-h-[52px] justify-center px-inset active:bg-secondary"
                >
                  <Text className="text-[17px] text-destructive">Delete account</Text>
                </Pressable>
              </Group>
            )}
          </>
        ) : (
          <View className="gap-item">
            <Text className="px-inset text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
              You're not signed in. An account is only needed for the AI training week and meal ideas.
            </Text>
            <Button variant="tinted" onPress={() => router.push("/sign-in")}>
              Sign in
            </Button>
          </View>
        )}
        {store ? (
          <Group title="Cairn">
            <Pressable accessibilityRole="button" onPress={() => void rate()} className="min-h-[52px] justify-center px-inset active:bg-secondary">
              <Text className="text-[17px] text-primary">Rate Cairn</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => void share()} className="min-h-[52px] justify-center px-inset active:bg-secondary">
              <Text className="text-[17px] text-primary">Share Cairn</Text>
            </Pressable>
          </Group>
        ) : null}
        <Group title="Privacy">
          {PRIVACY.map((line) => (
            <Text key={line} className="px-inset py-item text-[15px]" style={{ lineHeight: 20 }}>
              {line}
            </Text>
          ))}
        </Group>
      </ScrollView>
    </View>
  );
}
