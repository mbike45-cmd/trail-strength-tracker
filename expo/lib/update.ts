/** Where "Update now" sends people: the store's own page for this app, where the install happens. */
export type StoreLinks = { app?: string; web: string; store: string };

/** App Store id, known only once the app is listed there; without it iPhones get the notice without a button. */
export const IOS_APP_ID = "";

/**
 * Links for the platform the app runs on, or null when there is no store page to open.
 * `app` opens the store app directly; `web` is tried when that fails (no Play Store on the phone).
 */
export function storeLinks(platform: string, androidPackage: string | undefined, iosAppId = IOS_APP_ID): StoreLinks | null {
  if (platform === "ios") {
    if (!iosAppId) return null;
    return { app: `itms-apps://apps.apple.com/app/id${iosAppId}`, web: `https://apps.apple.com/app/id${iosAppId}`, store: "App Store" };
  }
  if (!androidPackage) return null;
  const web = `https://play.google.com/store/apps/details?id=${encodeURIComponent(androidPackage)}`;
  // Quick view runs in a browser, which has no Play Store app to hand over to.
  if (platform !== "android") return { web, store: "Google Play" };
  return { app: `market://details?id=${encodeURIComponent(androidPackage)}`, web, store: "Google Play" };
}

/** The message "Share Cairn" hands to the share sheet: the invitation followed by the store page. */
export function shareMessage(link: string): string {
  return `I'm logging my workouts and meals with Cairn — try it here: ${link}`;
}

/** The public privacy policy, the same page the Play listing links to. */
export const PRIVACY_URL = "https://cairn-trail-and-reps.lovable.app/privacy";
