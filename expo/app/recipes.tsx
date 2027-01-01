import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, Group, useHeader } from "@/components/form";
import { HeaderActions, Stepper } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { clearRecipeProblem } from "@/lib/recipe-job";
import { askProblem, formatMinutes, MAX_SERVINGS, MIN_SERVINGS, RECIPE_NEEDS, startDraft, toggleNeed, type SavedRecipe } from "@/lib/recipes";
import { newId, setRecipeAsk, setRecipeDraft, useStore } from "@/lib/store";
import { useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors, useTone } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/workouts";

const servingsLabel = (n: number) => `${n} ${n === 1 ? "serving" : "servings"}`;

export default function RecipesScreen() {
  const { recipeAsk: ask, recipeDraft: draft, recipes } = useStore();
  const { session, loading } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const header = useHeader();
  const toast = useToast();
  const c = useThemeColors();
  const tone = useTone("ideas");
  const [problem, setProblem] = useState("");

  const start = () => {
    const invalid = askProblem(ask);
    if (invalid) {
      setProblem(invalid);
      return;
    }
    if (!session) {
      router.push("/sign-in");
      return;
    }
    const previous = draft;
    clearRecipeProblem();
    setRecipeDraft(startDraft(ask, newId()));
    router.push("/recipe-build");
    // Starting over replaces the recipe that was being built, so it can be brought back.
    if (previous) toast.show({ message: "Started a new recipe", action: { label: "Undo", onPress: () => setRecipeDraft(previous) } });
  };

  const form = (
    <View className="gap-group pb-group">
      {draft ? (
        <Pressable accessibilityRole="button" onPress={() => router.push("/recipe-build")} className="rounded-card active:opacity-80" style={{ backgroundColor: tone.soft }}>
          <View className="min-h-[64px] flex-row items-center gap-item px-inset py-item">
            <View className="flex-1">
              <Text className="text-[17px] font-semibold">Continue your recipe</Text>
              <Text className="text-[15px] text-muted-foreground" numberOfLines={1}>
                {draft.base?.name ?? draft.question}
              </Text>
            </View>
            <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={c.mutedForeground} />
          </View>
        </Pressable>
      ) : null}

      <View className="gap-item">
        <Text accessibilityRole="header" className="ml-inset text-[22px] font-bold">
          What would you like to cook?
        </Text>
        <TextInput
          accessibilityLabel="What would you like to cook?"
          value={ask.question}
          onChangeText={(question) => {
            setProblem("");
            setRecipeAsk({ ...ask, question });
          }}
          placeholder="A good recipe for beef stew"
          placeholderTextColor={c.mutedForeground}
          multiline
          maxLength={200}
          textAlignVertical="top"
          className="min-h-[96px] rounded-card bg-card p-inset text-[17px] text-foreground"
          style={{ lineHeight: 22 }}
        />
      </View>

      <View className="gap-stack">
        <Text className="ml-inset text-[13px] text-muted-foreground">Dietary needs. Tick any that apply.</Text>
        <View className="flex-row flex-wrap gap-stack">
          {RECIPE_NEEDS.map((need) => {
            const on = ask.needs.includes(need.value);
            return (
              <Pressable
                key={need.value}
                accessibilityRole="checkbox"
                aria-checked={on}
                accessibilityLabel={need.label}
                onPress={() => {
                  tick();
                  setRecipeAsk({ ...ask, needs: toggleNeed(ask.needs, need.value) });
                }}
                className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-4 active:opacity-60", on ? "bg-primary" : "bg-card")}
              >
                <Text className={cn("text-[15px] font-semibold", on ? "text-primary-foreground" : "text-foreground")}>{need.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Group footer="Cairn sends what you asked for, what you ticked and what you typed here to an AI model, along with the recipe as it is built. Your logged meals are not sent.">
        <View className="min-h-[52px] justify-center px-inset py-stack">
          <Stepper label="Servings" value={ask.servings} min={MIN_SERVINGS} max={MAX_SERVINGS} onChange={(servings) => setRecipeAsk({ ...ask, servings })} />
        </View>
        <Field label="Notes" value={ask.notes} onChangeText={(notes) => setRecipeAsk({ ...ask, notes })} placeholder="No mushrooms, nut allergy" maxLength={200} />
      </Group>

      {recipes.length ? <Text className="ml-inset text-[22px] font-bold">Your recipes</Text> : null}
    </View>
  );

  const row = (recipe: SavedRecipe) => {
    const time = formatMinutes(recipe.minutes);
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: "/recipe", params: { id: recipe.id } })}
        className="mb-stack rounded-card bg-card active:bg-secondary"
      >
        <View className="min-h-[64px] flex-row items-center gap-item px-inset py-item">
          <View className="flex-1">
            <Text className="text-[17px] font-semibold" style={{ lineHeight: 22 }}>
              {recipe.name}
            </Text>
            <Text className="text-[15px] text-muted-foreground" numberOfLines={1} style={{ fontVariant: ["tabular-nums"] }}>
              {[servingsLabel(recipe.servings), `${formatNumber(recipe.calories, 0)} cal each`, time].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={c.mutedForeground} />
        </View>
      </Pressable>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: "Recipes" }} />
      <HeaderActions actions={[{ icon: "person.circle", label: "Account", onPress: () => router.push("/account") }]} />
      <FlatList
        data={recipes}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => row(item)}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group }}
        ListHeaderComponent={form}
        ListEmptyComponent={<Text className="ml-inset text-[15px] text-muted-foreground">Recipes you finish building are kept here, on this phone.</Text>}
      />
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable} className="gap-stack">
          {problem ? <Text className="text-center text-[15px] text-destructive">{problem}</Text> : null}
          {!problem && !loading && !session ? <Text className="text-center text-[13px] text-muted-foreground">You'll sign in first. Logging meals never needs an account.</Text> : null}
          <Button tone="ideas" className="min-h-[56px] rounded-card" disabled={loading} onPress={start}>
            Build my recipe
          </Button>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
