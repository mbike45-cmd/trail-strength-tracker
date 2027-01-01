import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** Stands where a Pro feature would be for someone on the free version, with the way to Go Pro. */
export function ProCard({ title, detail }: { title: string; detail: string }) {
  const router = useRouter();
  const c = useThemeColors();
  return (
    <View className="gap-item rounded-card bg-card p-inset">
      <View className="flex-row items-center gap-stack">
        <SymbolView {...symbolProps("lock")} size={20} tintColor={c.mutedForeground} />
        <Text className="flex-1 text-[17px] font-semibold">{title}</Text>
      </View>
      <Text className="text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
        {detail}
      </Text>
      <Button onPress={() => router.push("/pro")}>See Cairn Pro</Button>
    </View>
  );
}
