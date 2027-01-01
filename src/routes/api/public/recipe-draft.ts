import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { RecipeDraft, RecipeDraftInput } from "@/lib/api-schemas/recipe";

export const Route = createFileRoute("/api/public/recipe-draft")({
  server: {
    handlers: apiHandlers(
      // Signed-in callers only: each call spends the app's AI credits.
      apiPost({
        name: "draftRecipe",
        input: RecipeDraftInput,
        output: RecipeDraft,
        handler: async ({ input }) => {
          const { draftRecipe, RecipeError } = await import("@/lib/recipe.server");
          try {
            return await draftRecipe(input);
          } catch (error) {
            if (error instanceof RecipeError) throw apiError(error.status, error.message);
            throw error;
          }
        },
      }),
    ),
  },
});
