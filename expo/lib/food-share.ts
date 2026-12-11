import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

import { lookupBarcode } from "./food-lookup";
import { openFoodFactsFields, type SavedFood } from "./meals";

// Sharing is the one place a food leaves the phone: it goes straight to Open Food Facts, a public database,
// under the person's own Open Food Facts account. Its username and password are kept in the phone's secure storage.
const KEY = "cairn.openfoodfacts";

export type FoodAccount = { username: string; password: string };

// The browser has no secure storage, so there the account lasts until the page is closed.
let memory: FoodAccount | null = null;

export async function getFoodAccount(): Promise<FoodAccount | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as FoodAccount) : memory;
  } catch {
    return memory;
  }
}

export async function setFoodAccount(account: FoodAccount | null): Promise<void> {
  memory = account;
  try {
    if (account) await SecureStore.setItemAsync(KEY, JSON.stringify(account));
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    // Kept in memory only.
  }
}

export type ShareResult = { ok: true } | { ok: false; problem: "signin" | "exists" | "offline" | "refused" };

/** Adds a food to Open Food Facts. A barcode the database already knows is left alone, so nobody's entry is overwritten. */
export async function shareFood(food: SavedFood, account: FoodAccount): Promise<ShareResult> {
  if (!food.barcode) return { ok: false, problem: "refused" };
  const known = await lookupBarcode(food.barcode);
  if ("food" in known) return { ok: false, problem: "exists" };
  if (known.problem === "offline") return { ok: false, problem: "offline" };
  const body = new URLSearchParams({
    ...openFoodFactsFields(food),
    user_id: account.username,
    password: account.password,
    app_name: "Cairn",
    app_version: Constants.expoConfig?.version ?? "1",
  });
  try {
    const res = await fetch("https://world.openfoodfacts.org/cgi/product_jqm2.pl", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    // A wrong username or password is answered with 403.
    if (res.status === 403) return { ok: false, problem: "signin" };
    if (!res.ok) return { ok: false, problem: "offline" };
    const json = (await res.json().catch(() => null)) as { status?: unknown } | null;
    return json?.status === 1 ? { ok: true } : { ok: false, problem: "refused" };
  } catch {
    return { ok: false, problem: "offline" };
  }
}
