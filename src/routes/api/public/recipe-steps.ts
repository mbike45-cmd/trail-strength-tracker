import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { RecipeSteps, RecipeStepsInput } from "@/lib/api-schemas/recipe";

export const Route = createFileRoute("/api/public/recipe-steps")({
  server: {
    handlers: apiHandlers(
      // Signed-in callers only: each call spends the app's AI credits.
      apiPost({
        name: "writeRecipeSteps",
        input: RecipeStepsInput,
        output: RecipeSteps,
        handler: async ({ input }) => {
          const { writeRecipeSteps, RecipeError } = await import("@/lib/recipe.server");
          try {
            return await writeRecipeSteps(input);
          } catch (error) {
            if (error instanceof RecipeError) throw apiError(error.status, error.message);
            throw error;
          }
        },
      }),
    ),
  },
});
