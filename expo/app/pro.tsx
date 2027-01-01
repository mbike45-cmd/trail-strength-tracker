import Constants from "expo-constants";
import { Stack } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, Stat, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { buy, canBuy, loadOffers, manageUrl, restore, useBilling, usePro } from "@/lib/billing";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { FREE_PLAN_DAYS, type Offer } from "@/lib/pro";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

const INCLUDES = [
  "A week of meal ideas whenever you want one",
  "The 8-week chart of your active days and training time",
  `A new training week any time, not one every ${FREE_PLAN_DAYS} days`,
];

export default function ProScreen() {
  const header = useHeader();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const c = useThemeColors();
  const { offers, buying, restoring } = useBilling();
  const { pro } = usePro();

  useEffect(() => {
    if (canBuy && !pro) void loadOffers();
  }, [pro]);

  const purchase = async (offer: Offer) => {
    const result = await buy(offer);
    if (result === "bought") {
      success();
      toast.show({ message: "Welcome to Cairn Pro" });
    } else if (result === "pending") toast.show({ message: "Google Play is still waiting for the payment. Pro turns on once it goes through." });
    else if (result === "failed") toast.show({ message: "The purchase didn't go through. You haven't been charged. Try again." });
  };

  const bringBack = async () => {
    const found = await restore();
    toast.show({
      message:
        found === "failed"
          ? "Couldn't reach Google Play. Check your connection and try again."
          : found
            ? "Cairn Pro restored"
            : "No Cairn Pro purchase found on this Google account.",
    });
  };

  const manage = () => {
    const pkg = Constants.expoConfig?.android?.package;
    if (pkg) Linking.openURL(manageUrl(pkg)).catch(() => toast.show({ message: "Couldn't open Google Play. Open it yourself and go to Subscriptions." }));
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: pro ? "Cairn Pro" : "Go Pro" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: insets.bottom + space.group, gap: space.group }}
      >
        <View className="gap-item px-inset">
          <Text className="text-[28px] font-bold" style={{ lineHeight: 34 }}>
            {pro ? "You have Cairn Pro" : "Cairn Pro"}
          </Text>
          <View className="gap-stack">
            {INCLUDES.map((line) => (
              <View key={line} className="flex-row gap-stack">
                <SymbolView {...symbolProps("checkmark")} size={20} tintColor={c.primary} />
                <Text className="flex-1 text-[17px]" style={{ lineHeight: 22 }}>
                  {line}
                </Text>
              </View>
            ))}
          </View>
          <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
            Logging workouts and meals and the step counter stay free.
          </Text>
        </View>

        {pro ? (
          <Group footer={pro === "subscription" ? "Your subscription renews until you cancel it in Google Play." : undefined}>
            <Stat label="Your plan" value={pro === "lifetime" ? "Lifetime" : "Subscription"} />
            {pro === "subscription" ? (
              <Pressable accessibilityRole="button" onPress={manage} className="min-h-[52px] justify-center px-inset active:bg-secondary">
                <Text className="text-[17px] text-primary">Manage subscription</Text>
              </Pressable>
            ) : null}
          </Group>
        ) : !canBuy ? (
          <Text className="px-inset text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
            Cairn Pro can't be bought in this version of Cairn, so nothing is locked here. Update Cairn from Google Play to see the prices.
          </Text>
        ) : offers === "failed" ? (
          <View className="gap-item rounded-card bg-card p-inset">
            <Text className="text-[15px]" style={{ lineHeight: 20 }}>
              The prices couldn't be loaded from Google Play. Check your connection and that you're signed in to Google Play. Everything free keeps working.
            </Text>
            <Button variant="tinted" onPress={() => void loadOffers()}>
              Try again
            </Button>
          </View>
        ) : Array.isArray(offers) ? (
          <Group footer="Monthly and yearly renew automatically until you cancel in Google Play. Lifetime is paid once. Google Play handles the payment.">
            {offers.map((o) => (
              <View key={o.id} className="min-h-[68px] flex-row items-center gap-item px-inset py-item">
                <View className="flex-1">
                  <Text className="text-[17px] font-semibold">{o.title}</Text>
                  <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                    {o.price}
                  </Text>
                </View>
                <Button
                  accessibilityLabel={`${o.button} ${o.title.toLowerCase()}, ${o.price}`}
                  className="min-w-[112px]"
                  disabled={buying !== null}
                  style={{ opacity: buying !== null && buying !== o.id ? 0.5 : 1 }}
                  onPress={() => void purchase(o)}
                >
                  {buying === o.id ? "Opening…" : o.button}
                </Button>
              </View>
            ))}
          </Group>
        ) : (
          <View accessible accessibilityLabel="Loading prices from Google Play" className="gap-item rounded-card bg-card p-inset">
            {[0, 1, 2].map((i) => (
              <View key={i} className="min-h-[44px] flex-row items-center gap-item">
                <View className="flex-1 gap-stack">
                  <View className="h-[14px] w-1/3 rounded-full bg-muted" />
                  <View className="h-[12px] w-1/2 rounded-full bg-muted" />
                </View>
                <View className="h-[44px] w-[112px] rounded-control bg-muted" />
              </View>
            ))}
          </View>
        )}

        <Button variant="ghost" disabled={!canBuy || restoring} style={{ opacity: canBuy ? 1 : 0.5 }} onPress={() => void bringBack()}>
          {restoring ? "Checking Google Play…" : "Restore purchases"}
        </Button>
      </ScrollView>
    </View>
  );
}
