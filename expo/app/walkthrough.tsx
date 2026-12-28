import { Image } from "expo-image";
import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, ScrollView, type ScrollViewInstance, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { markWalkthroughSeen } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { activityColors, space, tones } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { WALKTHROUGH } from "@/lib/walkthrough";

function Badge({ color, children }: { color: string; children: ReactNode }) {
  return (
    <View className="h-[64px] w-[64px] items-center justify-center rounded-full" style={{ backgroundColor: color }}>
      {children}
    </View>
  );
}

const ink = activityColors.ink;

const art: Record<(typeof WALKTHROUGH)[number]["key"], ReactNode> = {
  welcome: (
    <Image
      source={require("../assets/icon.png")}
      accessibilityLabel="Cairn"
      style={{ width: 112, height: 112, borderRadius: 26 }}
    />
  ),
  workouts: (
    <View className="flex-row gap-item">
      <Badge color={activityColors.weights}>
        <SymbolView {...symbolProps("dumbbell")} size={32} tintColor={ink} />
      </Badge>
      <Badge color={activityColors.treadmill}>
        <SymbolView {...symbolProps("figure.run")} size={32} tintColor={ink} />
      </Badge>
      <Badge color={activityColors.hike}>
        <SymbolView {...symbolProps("figure.hiking")} size={32} tintColor={ink} />
      </Badge>
      <Badge color={activityColors.stairs}>
        <SymbolView {...symbolProps("figure.stairs", { android: "stairs" })} size={32} tintColor={ink} />
      </Badge>
    </View>
  ),
  meals: (
    <View className="flex-row gap-item">
      <Badge color={tones.meal.fill}>
        <SymbolView {...symbolProps("fork.knife")} size={32} tintColor={tones.meal.ink} />
      </Badge>
      <Badge color={tones.ideas.fill}>
        <SymbolView {...symbolProps("sparkles")} size={32} tintColor={tones.ideas.ink} />
      </Badge>
      <Badge color={tones.progress.fill}>
        <SymbolView {...symbolProps("figure.walk")} size={32} tintColor={tones.progress.ink} />
      </Badge>
    </View>
  ),
  ready: (
    <Badge color={tones.workout.fill}>
      <SymbolView {...symbolProps("checkmark.circle")} size={36} tintColor={tones.workout.ink} />
    </Badge>
  ),
};

export default function WalkthroughScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroller = useRef<ScrollViewInstance>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [page, setPage] = useState(0);
  const last = WALKTHROUGH.length - 1;

  // Seen as soon as it is shown, so it never comes back on a later open even if the app is closed part-way.
  useEffect(() => {
    markWalkthroughSeen();
  }, []);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const next = () => {
    if (page >= last) return close();
    scroller.current?.scrollTo({ x: (page + 1) * width, animated: true });
  };

  const onLayout = (e: LayoutChangeEvent) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    setPage(Math.max(0, Math.min(last, Math.round(e.nativeEvent.contentOffset.x / width))));
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom + space.inset }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View className="min-h-[44px] flex-row justify-end px-stack">
        <Button variant="ghost" accessibilityLabel="Skip the walkthrough" onPress={close}>
          Skip
        </Button>
      </View>
      <View className="flex-1" onLayout={onLayout}>
        {width ? (
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            {WALKTHROUGH.map((screen) => (
              <View key={screen.key} style={{ width, height }} className="items-center justify-center px-group">
                <View className="w-full max-w-[420px] items-center">
                  {art[screen.key]}
                  <Text className="mt-group text-center text-[28px] font-bold leading-[34px]">{screen.title}</Text>
                  {screen.lines.map((line) => (
                    <Text key={line} className="mt-item text-center text-[17px] leading-[24px] text-muted-foreground">
                      {line}
                    </Text>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>
      <View className="w-full max-w-[420px] gap-inset self-center px-margin">
        <View
          className="flex-row items-center justify-center gap-stack"
          accessible
          accessibilityLabel={`Screen ${page + 1} of ${WALKTHROUGH.length}`}
        >
          {WALKTHROUGH.map((screen, i) => (
            <View key={screen.key} className={cn("h-[8px] rounded-full", i === page ? "w-[24px] bg-primary" : "w-[8px] bg-muted-foreground/30")} />
          ))}
        </View>
        <Button onPress={next} className="min-h-[52px]">
          {page >= last ? "Get started" : "Next"}
        </Button>
      </View>
    </View>
  );
}
