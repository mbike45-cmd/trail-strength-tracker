import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { MealRecipe, MealRecipeInput } from "@/lib/api-schemas/meal-week";

export const Route = createFileRoute("/api/public/meal-recipe")({
  server: {
    handlers: apiHandlers(
      // Signed-in callers only: each call spends the app's AI credits.
      apiPost({
        name: "suggestMealRecipe",
        input: MealRecipeInput,
        output: MealRecipe,
        handler: async ({ input }) => {
          const { suggestMealRecipe, MealWeekError } = await import("@/lib/meal-week.server");
          try {
            return await suggestMealRecipe(input);
          } catch (error) {
            if (error instanceof MealWeekError) throw apiError(error.status, error.message);
            throw error;
          }
        },
      }),
    ),
  },
});
