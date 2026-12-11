# Cairn — project rules

- The app is a phone app under `expo/`; there is no web app. Why: the user asked for an Android app.
- Workouts live on the device in AsyncStorage through `expo/lib/store.ts`; no backend. Why: single-user tracker, nothing to share.
- Values are stored in miles, feet and pounds; the units setting only converts at display and input (`expo/lib/workouts.ts`). Why: switching units must never rewrite history.
- Pure logic stays in `expo/lib/workouts.ts` and `expo/lib/healthMap.ts` (no react-native imports) with tests in `expo/lib/workouts.test.ts`, run with `bun test lib` from `expo/`.
- Example workouts carry `sample: true` and are excluded from every total.
- Health Connect is loaded only through `expo/lib/health.ts`; keep `react-native-health-connect` on 5.x until the Expo SDK ships React Native 0.89 (6.x needs it). 5.x needs `expo/plugins/with-health-connect-delegate.js` to register the permission delegate in MainActivity.
- Imported sessions get the id `hc-<health record id>` so a repeat import never duplicates.
