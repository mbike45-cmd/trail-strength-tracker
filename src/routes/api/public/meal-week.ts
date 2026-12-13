import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { MealWeek, MealWeekInput } from "@/lib/api-schemas/meal-week";

export const Route = createFileRoute("/api/public/meal-week")({
  server: {
    handlers: apiHandlers(
      // Signed-in callers only: each call spends the app's AI credits.
      apiPost({
        name: "suggestMealWeek",
        input: MealWeekInput,
        output: MealWeek,
        handler: async ({ input }) => {
          const { suggestMealWeek, MealWeekError } = await import("@/lib/meal-week.server");
          try {
            return await suggestMealWeek(input);
          } catch (error) {
            if (error instanceof MealWeekError) throw apiError(error.status, error.message);
            throw error;
          }
        },
      }),
    ),
  },
});
