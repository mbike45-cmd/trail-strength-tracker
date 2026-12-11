import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { TrainingWeek, TrainingWeekInput } from "@/lib/api-schemas/training-week";

export const Route = createFileRoute("/api/public/training-week")({
  server: {
    handlers: apiHandlers(
      // Signed-in callers only: each call spends the app's AI credits.
      apiPost({
        name: "suggestTrainingWeek",
        input: TrainingWeekInput,
        output: TrainingWeek,
        handler: async ({ input }) => {
          const { suggestTrainingWeek, TrainingWeekError } = await import("@/lib/training-week.server");
          try {
            return await suggestTrainingWeek(input);
          } catch (error) {
            if (error instanceof TrainingWeekError) throw apiError(error.status, error.message);
            throw error;
          }
        },
      }),
    ),
  },
});
