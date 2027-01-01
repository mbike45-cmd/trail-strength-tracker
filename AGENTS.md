<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
- The phone reaches the server only through operations declared with `apiHandlers` under `src/routes/api/public/` and the generated `expo/lib/api.gen.ts` (run `bun run gen:api` after changing one).
- AI Gateway calls live in `src/lib/*.server.ts`, use the `@lovable.dev/ai-gateway` stream functions, and sit behind a signed-in operation. Why: each call spends AI credits, so no open endpoint.
- An account (email and password, Lovable Cloud) is required only for AI features; logging and import must keep working signed out. Any account feature keeps the in-app delete (`deleteAccount`) and the privacy text in `expo/app/account.tsx` current.
- What is shared with the model is built in `expo/lib/plan.ts` (`historyForPlan`): own workouts only, no examples, no notes.
- Password reset emails from the phone (`expo/lib/password-reset.ts`) land on the web page `src/routes/reset-password.tsx` at the API origin; signed-in changes go through `expo/app/change-password.tsx` with the current password. Why: the phone has no deep-link reset flow.
- Colors drawn over the week card photo and the per-activity colors live in `expo/lib/theme.ts` (`scenery`, `activityColors`) and are the same in light and dark. Why: the photo is dark in both schemes.
- The weekly goal is the store's `daysPerWeek`, shared by the goal tracker (`expo/app/progress.tsx`) and the AI week; trend and streak maths live in `expo/lib/workouts.ts` and the chart is plain views. Why: one target everywhere, and no Skia so native builds stay fast.
- A plan day carries `steps` (name + detail); edits go through `editPlanDay` in `expo/lib/plan.ts` and are saved on the phone only. New fields on `TrainingDay` are additive so installed builds keep working without an `API_VERSION` bump.
- Meals live in the phone store (`meals`) with pure logic in `expo/lib/meals.ts`; they stay on the phone and are never sent to the AI week. Barcode lookups and name searches go straight from the phone to Open Food Facts (`expo/lib/food-lookup.ts`), sending only the barcode or the typed food name; a name search runs only on an explicit tap, never as the person types. Why: it is keyless and public, so scanning works signed out.
- `expo-camera` is loaded only through `expo/lib/camera.ts` (null when the native module is missing), and the scan screen always offers typing the barcode. Why: installs from before the camera was added, and the browser, have no camera module.
- The person's own foods live in the phone store (`myFoods`), win over Open Food Facts on a scan, and leave the phone only through `shareFood` in `expo/lib/food-share.ts`: a per-food tap with its own confirmation, never automatic, never overwriting a barcode Open Food Facts already has, using the person's own Open Food Facts login kept in secure storage. Why: the public write is permanent and homemade food has no barcode.
- The AI meal week (`suggestMealWeek`, `src/lib/meal-week.server.ts`) receives only what `expo/app/meal-plan.tsx` sends from the store's `mealPrefs`: ticked foods, ticked eating styles (`styles`, combinable; high protein when none; optional in the input so older builds keep working), a daily calorie target (never under `MIN_CALORIES`) and a leave-out line; logged meals and My foods are never sent. Each meal carries `options` (count set only by `OPTIONS_PER_MEAL` in `src/lib/api-schemas/meal-week.ts`, kept low because each option adds AI cost; the phone shows however many arrive) and the pick (`chosen`) lives on the phone; pure logic is in `expo/lib/meal-plan.ts`. Why: meals stay private, and picks must survive without a server.
- A suggested meal's recipe is written on demand (`suggestMealRecipe`, one option per call, opened from `expo/app/meal-recipe.tsx`) and kept on that option (`recipe`) in the phone's plan; it sends only that option's name, portion, calories, protein and the leave-out line. Why: recipes for a whole week in one call would take minutes and spend credits on meals never cooked.
- Store materials: listing text in `expo/store.config.json`, Play graphics in `expo/assets/play/` (512 icon, 1024x500 feature graphic, 1080x1920 screenshots). The public `/privacy` and `/delete-account` web pages share `src/components/legal-page.tsx` and `src/lib/site.ts`; keep `/privacy` in step with the privacy text in `expo/app/account.tsx`. Why: Google Play needs both URLs, and the two texts must not disagree.
- `/delete-account` signs in on the web and calls the phone's `deleteAccount` operation with that token, then signs out. Why: one deletion path for app and web.
- The update pop-up is `expo/components/update-prompt.tsx` (store links in `expo/lib/update.ts`), shown by `lovable-api-gate.tsx` in place of its stock banner; it appears when `src/lib/lovable-api-floor.json` sets `updateAvailable` above the installed `version`. Repeat the gate edit if a skill release replaces that file. Why: Android installs updates only through the store.
- Each area of the app has one color in `tones` (`expo/lib/theme.ts`: workout, progress, meal, ideas, plan); its main buttons take it through the `tone` prop of `Button` and its home row through `HomeRow`. Buttons with no area (account, sign-in) keep the accent. Why: a color tells people which part of the app an action belongs to.
- Recent on home and the archive (`expo/app/archive.tsx`) both come from `splitRecent` in `expo/lib/workouts.ts` (window: the store's `recentDays`, default `RECENT_DAYS`); archiving only changes where a workout is listed, never the stored data.
- Steps are daily totals read from Health Connect (`expo/lib/healthSteps.ts`), cached in the store (`steps`, `stepGoal`), pure logic in `expo/lib/steps.ts`; the permission sheet opens only from the button on `expo/app/steps.tsx`, and steps are never sent to the AI week. A new Health Connect record type needs its permission in `expo/app.json` and both privacy texts. Why: Play reviews every health permission.
- Listed weight exercises and their built-in examples live together in `expo/lib/exercises.ts` (a test requires a guide per listed name). Why: free, offline, no AI.
- The recipe builder (`expo/app/recipes.tsx`, `recipe-build.tsx`) is staged: `draftRecipe` settles dish and ingredients, and `writeRecipeSteps` runs only after the cook approves them; approved steps are sent back as `kept` and never rewritten. Stage logic is pure in `expo/lib/recipes.ts`; the draft and finished recipes live in the phone store; the one request under way lives in `expo/lib/recipe-job.ts`. It sends only the question, ticked needs, notes, servings and the draft. Why: approval gates each stage, and a request must not be paid for twice when the screen is reopened.
- Cairn Pro is sold only through Google Play Billing (`expo-iap`, loaded only in `expo/lib/billing.ts`, excluded from iOS autolinking); product ids, who has Pro, the free allowance and the lock rule are pure in `expo/lib/pro.ts`. Screens read `usePro().locked`; an install without the billing module locks nothing, and a failed store check keeps the Pro last saved. Why: the app must keep working when billing is missing or unreachable, and iOS builds must not pull the Swift package.
