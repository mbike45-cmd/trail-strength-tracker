import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, useHeader } from "@/components/form";
import { HeaderActions } from "@/components/native";
import { AI_RECIPE_NOTE, IngredientList, RecipeHead, StepRow } from "@/components/recipe-parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { readable } from "@/lib/layout";
import { SLOT_LABEL } from "@/lib/meals";
import { mealFromRecipe, needSummary } from "@/lib/recipes";
import { deleteMeal, deleteRecipe, newId, saveMeal, saveRecipe, useStore } from "@/lib/store";
import { space } from "@/lib/theme";

/** A recipe the person finished building, read from the phone. */
export default function RecipeScreen() {
  const { id = "" } = useLocalSearchParams<{ id?: string }>();
  const { recipes } = useStore();
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const recipe = recipes.find((r) => r.id === id);

  if (!recipe) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-margin">
        <Stack.Screen options={{ ...header, title: "Recipe" }} />
        <Text className="text-center text-[15px] text-muted-foreground">This recipe is no longer saved.</Text>
      </View>
    );
  }

  const log = () => {
    const entry = mealFromRecipe(recipe, new Date(), newId());
    saveMeal(entry);
    toast.show({ message: `One serving logged as ${SLOT_LABEL[entry.slot].toLowerCase()}`, action: { label: "Undo", onPress: () => deleteMeal(entry.id) } });
  };

  const remove = () => {
    const removed = deleteRecipe(recipe.id);
    router.back();
    if (removed) toast.show({ message: "Recipe deleted", action: { label: "Undo", onPress: () => saveRecipe(removed) } });
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ ...header, title: "Recipe" }} />
      <HeaderActions actions={[{ icon: "trash", label: "Delete", onPress: remove }]} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}>
        <RecipeHead recipe={recipe} eyebrow={needSummary(recipe.needs)} />
        <IngredientList recipe={recipe} />
        <Group title="Method" footer={AI_RECIPE_NOTE}>
          {recipe.steps.map((step, i) => (
            <StepRow key={i} index={i} text={step} />
          ))}
        </Group>
      </ScrollView>
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable}>
          <Button tone="ideas" className="min-h-[56px] rounded-card" onPress={log}>
            Log one serving today
          </Button>
        </View>
      </View>
    </View>
  );
}
