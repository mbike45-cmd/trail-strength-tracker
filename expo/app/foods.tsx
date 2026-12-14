import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, Group, useHeader } from "@/components/form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { savedAsFood, searchFoods, type SavedFood } from "@/lib/meals";
import { useStore } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/workouts";

export default function FoodsScreen() {
  const { myFoods, loaded } = useStore();
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const [query, setQuery] = useState("");
  const foods = searchFoods(myFoods, query);

  const log = (f: SavedFood) => router.push({ pathname: "/meal", params: { food: JSON.stringify(savedAsFood(f)) } });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: "My foods" }} />
      <FlatList
        data={foods}
        keyExtractor={(f) => f.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, paddingHorizontal: space.inset, paddingTop: space.inset, paddingBottom: insets.bottom + 120 }}
        ListHeaderComponent={
          myFoods.length ? (
            <View className="gap-group pb-stack">
              {myFoods.length > 3 ? (
                <Group>
                  <Field label="Search" value={query} onChangeText={setQuery} placeholder="Name or brand" autoCorrect={false} returnKeyType="search" />
                </Group>
              ) : null}
              <Text className="ml-inset text-[13px] text-muted-foreground">Tap a food to log it. Use the pencil to change it.</Text>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          !loaded ? undefined : myFoods.length ? (
            <Text className="mt-group text-center text-[15px] text-muted-foreground">{`Nothing in your foods matches "${query.trim()}".`}</Text>
          ) : (
            <View className="mt-group items-center gap-stack px-margin">
              <Text className="text-center text-[22px] font-bold">No foods of your own yet</Text>
              <Text className="text-center text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
                Add a homemade dish or anything the food database is missing. It is saved on this phone, ready to log again or to find by its barcode.
              </Text>
            </View>
          )
        }
        renderItem={({ item, index }) => {
          const last = index === foods.length - 1;
          return (
            <View className={cn("overflow-hidden bg-card", index === 0 && "rounded-t-card", last && "rounded-b-card")}>
              <View className="flex-row items-center">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Log ${item.name}`}
                  onPress={() => log(item)}
                  className="min-h-[64px] flex-1 flex-row items-center gap-item py-item pl-inset active:bg-secondary"
                >
                  <View className="flex-1">
                    <Text className="text-[17px] font-semibold" numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                      {[item.serving || "1 serving", item.brand].filter(Boolean).join(" · ")}
                    </Text>
                  </View>
                  <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                    {`${formatNumber(item.per.calories, 0)} cal`}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${item.name}`}
                  onPress={() => router.push({ pathname: "/food", params: { id: item.id } })}
                  className="min-h-[64px] min-w-[52px] items-center justify-center active:bg-secondary"
                >
                  <SymbolView {...symbolProps("pencil")} size={20} tintColor={c.mutedForeground} />
                </Pressable>
              </View>
              {last ? null : <View className="ml-inset h-hairline bg-border" />}
            </View>
          );
        }}
      />
      <View className="absolute bottom-0 left-0 right-0 bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable}>
          <Button tone="meal" className="min-h-[56px] rounded-card" onPress={() => router.push("/food")}>
            Add a food
          </Button>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
