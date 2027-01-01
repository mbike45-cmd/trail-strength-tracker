import { Stack, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, type ScrollViewInstance, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Group, useHeader } from "@/components/form";
import { HeaderActions } from "@/components/native";
import { AI_RECIPE_NOTE, IngredientList, RecipeHead, StepRow, WritingPlaceholder } from "@/components/recipe-parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ApiError, draftRecipe, writeRecipeSteps } from "@/lib/api.gen";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { clearRecipeProblem, runRecipeJob, useRecipeJob } from "@/lib/recipe-job";
import {
  approveAllSteps,
  approveIngredients,
  approveStep,
  cleanSteps,
  finishRecipe,
  needSummary,
  reopenIngredients,
  stageOf,
  toBase,
  withBase,
  withSteps,
  type RecipeDraft,
} from "@/lib/recipes";
import { getState, saveRecipe, setRecipeAsk, setRecipeDraft, useStore } from "@/lib/store";
import { useSession } from "@/lib/supabase-auth";
import { space, useThemeColors, useTone } from "@/lib/theme";

const NOT_A_DISH = "That doesn't look like something to cook. Ask for a dish or a kind of meal.";

function problemFor(error: unknown): string {
  if (error instanceof BackendUnavailableError) return "Recipes aren't available in this preview.";
  if (error instanceof ApiError) {
    if (error.status === 401) return "Sign in again to build this recipe.";
    if (error.status === 402) return "The app's AI allowance has run out, so the recipe couldn't be written.";
    if (error.status === 422) return NOT_A_DISH;
    if (error.status === 429) return "Too many requests right now. Try again in a minute.";
  }
  return "The recipe couldn't be written. Check your connection and try again.";
}

/** Stage one: the dish and its ingredients, or the same with a change the cook asked for. */
function requestBase(d: RecipeDraft, change?: string) {
  return runRecipeJob(
    `${d.id}:${change ? "change" : "dish"}`,
    async () => {
      const revise = change && d.base ? { current: { name: d.base.name.slice(0, 120), ingredients: d.base.ingredients.map((i) => i.slice(0, 200)) }, change } : {};
      const raw = await draftRecipe({ question: d.question, needs: d.needs, notes: d.notes, servings: d.servings, ...revise });
      const base = toBase(raw, d.servings);
      if (!base) throw new Error("The answer had no dish or ingredients.");
      // The recipe may have been replaced or discarded while this was being written; keep it only where it was asked for.
      if (getState().recipeDraft === d) setRecipeDraft(withBase(d, base));
    },
    problemFor,
  );
}

/** Stage two: the steps after the ones already approved, or those steps with a change the cook asked for. */
function requestSteps(d: RecipeDraft, change?: string) {
  const base = d.base;
  if (!base) return Promise.resolve(false);
  return runRecipeJob(
    `${d.id}:${change ? "change" : "writing"}`,
    async () => {
      const kept = d.steps.slice(0, d.approved).map((s) => s.slice(0, 600));
      const rest = d.steps.slice(d.approved).map((s) => s.slice(0, 600));
      const raw = await writeRecipeSteps({
        name: base.name.slice(0, 120),
        servings: base.servings,
        ingredients: base.ingredients.map((i) => i.slice(0, 200)),
        needs: d.needs,
        notes: d.notes,
        ...(kept.length ? { kept: kept.slice(0, 20) } : {}),
        ...(change && rest.length ? { current: rest.slice(0, 20), change } : {}),
      });
      const steps = cleanSteps(raw.steps);
      if (!steps.length) throw new Error("The answer had no steps.");
      if (getState().recipeDraft === d) setRecipeDraft(withSteps(d, steps, raw.minutes));
    },
    problemFor,
  );
}

export default function RecipeBuildScreen() {
  const { recipeDraft: draft } = useStore();
  const { session, loading } = useSession();
  const job = useRecipeJob();
  const header = useHeader();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const c = useThemeColors();
  const tone = useTone("ideas");
  const scroller = useRef<ScrollViewInstance>(null);
  const [changing, setChanging] = useState(false);
  const [change, setChange] = useState("");
  const [finished, setFinished] = useState(false);

  const stage = draft ? stageOf(draft) : null;
  const signedIn = Boolean(session);
  const mine = draft ? job.running?.startsWith(`${draft.id}:`) === true : false;
  const busy = job.running !== null;
  const problem = draft && job.problem?.key.startsWith(`${draft.id}:`) ? job.problem.text : "";

  // Opening a stage is the request for it: the dish after asking, the steps after the ingredients are approved.
  // A stage that failed waits for Try again instead of asking again by itself.
  useEffect(() => {
    if (!draft || loading || !signedIn || busy || problem) return;
    if (stage === "dish") void requestBase(draft);
    else if (stage === "writing") void requestSteps(draft);
  }, [draft, stage, loading, signedIn, busy, problem]);

  // Keep what was just written or approved in view.
  const shown = draft ? draft.approved + draft.steps.length : 0;
  useEffect(() => {
    if (shown) scroller.current?.scrollToEnd({ animated: true });
  }, [shown]);

  if (finished) return <View className="flex-1 bg-background" />;

  if (!draft || !stage) {
    return (
      <View className="flex-1 items-center justify-center gap-item bg-background p-margin">
        <Stack.Screen options={{ ...header, title: "Your recipe" }} />
        <Text className="text-center text-[15px] text-muted-foreground">No recipe is being built right now.</Text>
        <Button tone="ideas" variant="tinted" className="min-h-[48px] rounded-card" onPress={() => router.replace("/recipes")}>
          Ask for a recipe
        </Button>
      </View>
    );
  }

  const base = draft.base;
  const pending = draft.steps[draft.approved];
  const left = draft.steps.length - draft.approved - 1;

  const retry = () => {
    clearRecipeProblem();
    if (stage === "dish") void requestBase(draft);
    else if (stage === "writing") void requestSteps(draft);
  };

  const finish = (done: RecipeDraft) => {
    const saved = finishRecipe(done, new Date());
    if (!saved) return;
    setFinished(true);
    saveRecipe(saved);
    setRecipeDraft(null);
    setRecipeAsk({ ...getState().recipeAsk, question: "" });
    success();
    router.replace({ pathname: "/recipe", params: { id: saved.id } });
    toast.show({ message: "Recipe saved" });
  };

  const approve = () => {
    if (stage === "ingredients") {
      success();
      setRecipeDraft(approveIngredients(draft));
      return;
    }
    const next = approveStep(draft);
    if (stageOf(next) === "done") finish(next);
    else {
      tick();
      setRecipeDraft(next);
    }
  };

  const sendChange = async () => {
    const text = change.trim();
    if (!text) return;
    setChanging(false);
    const ok = await (stage === "ingredients" ? requestBase(draft, text) : requestSteps(draft, text));
    // What they typed is kept until the change has been made, so a failed request can be sent again.
    if (ok) setChange("");
    else setChanging(true);
  };

  const reopen = () => {
    const previous = draft;
    setRecipeDraft(reopenIngredients(draft));
    toast.show({ message: "Ingredients reopened", action: { label: "Undo", onPress: () => setRecipeDraft(previous) } });
  };

  const discard = () => {
    const previous = draft;
    setRecipeDraft(null);
    router.back();
    toast.show({ message: "Recipe discarded", action: { label: "Undo", onPress: () => setRecipeDraft(previous) } });
  };

  const needs = needSummary(draft.needs);
  const canDecide = !busy && (stage === "ingredients" || stage === "steps");

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ ...header, title: "Your recipe" }} />
      <HeaderActions actions={[{ icon: "trash", label: "Discard", onPress: discard }]} />
      <ScrollView
        ref={scroller}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        contentContainerStyle={{ ...readable, padding: space.inset, paddingBottom: space.group, gap: space.group }}
      >
        {base ? (
          <RecipeHead recipe={base} eyebrow={needs ? `You asked: ${draft.question} · ${needs}` : `You asked: ${draft.question}`} />
        ) : (
          <View className="gap-inline px-inset">
            <Text className="text-[13px] text-muted-foreground">{needs ? `You asked for · ${needs}` : "You asked for"}</Text>
            <Text accessibilityRole="header" className="text-[22px] font-bold" style={{ lineHeight: 28 }}>
              {draft.question}
            </Text>
          </View>
        )}

        {base?.note ? (
          <View className="rounded-card p-inset" style={{ backgroundColor: tone.soft }}>
            <Text className="text-[15px]" style={{ lineHeight: 20 }}>
              {base.note}
            </Text>
          </View>
        ) : null}

        {stage === "dish" ? (
          mine || loading ? (
            <WritingPlaceholder label="Choosing the dish and its ingredients. This takes a few seconds." />
          ) : (
            <Text className="px-inset text-[15px] text-muted-foreground" style={{ lineHeight: 20 }}>
              {signedIn ? "The ingredients come first. You approve them before any cooking step is written." : "Sign in to build this recipe."}
            </Text>
          )
        ) : null}

        {base ? (
          mine && stage === "ingredients" ? (
            <WritingPlaceholder label="Changing the ingredients. This takes a few seconds." />
          ) : (
            <View className="gap-stack">
              <IngredientList recipe={base} approved={draft.ingredientsApproved} />
              {draft.ingredientsApproved && !busy ? (
                <Pressable accessibilityRole="button" onPress={reopen} className="min-h-[44px] justify-center self-start px-inset active:opacity-60">
                  <Text className="text-[17px] text-primary">Change the ingredients</Text>
                </Pressable>
              ) : null}
            </View>
          )
        ) : null}

        {stage === "writing" && mine ? <WritingPlaceholder label="Writing the cooking steps. This takes a few seconds." /> : null}

        {draft.approved > 0 ? (
          <Group title="Method · approved so far">
            {draft.steps.slice(0, draft.approved).map((step, i) => (
              <StepRow key={i} index={i} text={step} approved />
            ))}
          </Group>
        ) : null}

        {stage === "steps" && pending ? (
          mine ? (
            <WritingPlaceholder label="Rewriting the steps. This takes a few seconds." rows={4} />
          ) : (
            <View className="gap-stack">
              <View accessible accessibilityLabel={`Step ${draft.approved + 1} of ${draft.steps.length}, waiting for your approval. ${pending}`} className="gap-stack rounded-card p-inset" style={{ backgroundColor: tone.soft }}>
                <Text className="text-[13px] font-semibold" style={{ color: tone.text, fontVariant: ["tabular-nums"] }}>
                  {`Step ${draft.approved + 1} of ${draft.steps.length}`}
                </Text>
                <Text className="text-[17px]" style={{ lineHeight: 22 }}>
                  {pending}
                </Text>
              </View>
              {left > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => finish(approveAllSteps(draft))}
                  className="min-h-[44px] justify-center self-start px-inset active:opacity-60"
                >
                  <Text className="text-[17px] text-primary">{`Approve this and the ${left === 1 ? "last step" : `${left} steps after it`}`}</Text>
                </Pressable>
              ) : null}
            </View>
          )
        ) : null}

        {base ? <Text className="ml-inset text-[13px] text-muted-foreground">{AI_RECIPE_NOTE}</Text> : null}
      </ScrollView>

      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable} className="gap-stack">
          {problem ? <Text className="text-center text-[15px] text-destructive">{problem}</Text> : null}
          {changing && canDecide ? (
            <>
              <TextInput
                accessibilityLabel="What should change?"
                autoFocus
                value={change}
                onChangeText={setChange}
                placeholder={stage === "ingredients" ? "Use chicken instead of beef" : "Use the oven instead of the stove"}
                placeholderTextColor={c.mutedForeground}
                maxLength={300}
                returnKeyType="send"
                onSubmitEditing={() => void sendChange()}
                className="min-h-[52px] rounded-card bg-card px-inset py-item text-[17px] text-foreground"
              />
              <View className="flex-row gap-stack">
                <Button variant="ghost" className="min-h-[52px] flex-1 rounded-card" onPress={() => setChanging(false)}>
                  Cancel
                </Button>
                <Button tone="ideas" className="min-h-[52px] flex-1 rounded-card" disabled={!change.trim()} style={{ opacity: change.trim() ? 1 : 0.5 }} onPress={() => void sendChange()}>
                  Send change
                </Button>
              </View>
            </>
          ) : canDecide ? (
            <>
              <Button tone="ideas" className="min-h-[56px] rounded-card" onPress={approve}>
                {stage === "ingredients" ? "Approve ingredients" : `Approve step ${draft.approved + 1}`}
              </Button>
              <Button tone="ideas" variant="tinted" className="min-h-[48px] rounded-card" onPress={() => setChanging(true)}>
                {stage === "ingredients" ? "Ask for a change" : "Change this step"}
              </Button>
            </>
          ) : busy ? (
            <Button tone="ideas" className="min-h-[56px] rounded-card" disabled style={{ opacity: 0.5 }}>
              Writing…
            </Button>
          ) : !signedIn && !loading ? (
            <Button tone="ideas" className="min-h-[56px] rounded-card" onPress={() => router.push("/sign-in")}>
              Sign in
            </Button>
          ) : problem ? (
            <>
              <Button tone="ideas" className="min-h-[56px] rounded-card" onPress={retry}>
                Try again
              </Button>
              {stage === "dish" ? (
                <Button tone="ideas" variant="tinted" className="min-h-[48px] rounded-card" onPress={() => router.back()}>
                  Change what I asked for
                </Button>
              ) : null}
            </>
          ) : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
