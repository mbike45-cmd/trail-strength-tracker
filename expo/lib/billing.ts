import { requireOptionalNativeModule } from "expo";
import type * as IapModule from "expo-iap";
import { useSyncExternalStore } from "react";

import { isLocked, offersFrom, PRO_LIFETIME, PRO_SUBSCRIPTION, proFrom, type Offer, type OfferId, type ProSource, type StoreOffer } from "./pro";
import { getState, setPro, useStore, whenLoaded } from "./store";

// Null wherever Google Play Billing is not part of the app (the browser, an iPhone, an install from before
// purchases were added): nothing can be bought there, so nothing is locked there either.
export const Iap: typeof IapModule | null = requireOptionalNativeModule("ExpoIap") ? require("expo-iap") : null;

/** Whether this install can sell Pro at all. */
export const canBuy = Iap !== null;

export type BillingState = {
  /** `idle` before the options were asked for, `failed` when the store could not be reached. */
  offers: "idle" | "loading" | "failed" | Offer[];
  /** The option whose purchase sheet is open. */
  buying: OfferId | null;
  restoring: boolean;
};

let state: BillingState = { offers: "idle", buying: null, restoring: false };
const listeners = new Set<() => void>();
function set(next: Partial<BillingState>) {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

export function useBilling(): BillingState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/** Whether Pro features are locked for this person right now. */
export function usePro(): { pro: ProSource | null; locked: boolean } {
  const { pro } = useStore();
  return { pro, locked: isLocked(canBuy, pro) };
}

export type BuyResult = "bought" | "cancelled" | "pending" | "failed";
let settle: ((result: BuyResult) => void) | null = null;
const finish = (result: BuyResult) => {
  settle?.(result);
  settle = null;
};

let connection: Promise<void> | null = null;

/** One connection to Google Play for the life of the app; a failed attempt can be tried again. */
function connect(iap: typeof IapModule): Promise<void> {
  connection ??= (async () => {
    if (!(await iap.initConnection())) throw new Error("Google Play Billing is not available");
    iap.purchaseUpdatedListener((purchase) => {
      void (async () => {
        if (purchase.purchaseState !== "purchased") {
          finish("pending");
          return;
        }
        try {
          // Google refunds a purchase that is not confirmed within three days.
          await iap.finishTransaction({ purchase, isConsumable: false });
          await refreshPro();
          finish("bought");
        } catch {
          finish("failed");
        }
      })();
    });
    iap.purchaseErrorListener((error) => {
      if (error.code === iap.ErrorCode.UserCancelled) finish("cancelled");
      else if (error.code === iap.ErrorCode.AlreadyOwned) void refreshPro().then(() => finish("bought"), () => finish("failed"));
      else finish("failed");
    });
  })().catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

/**
 * Asks Google Play what this Google account owns and saves the answer. This is also the restore: a purchase made
 * on another phone or before a reinstall comes back here. Throws when the store can't be reached, and then what
 * was last saved stays.
 */
export async function refreshPro(): Promise<ProSource | null> {
  if (!Iap) return getState().pro;
  await connect(Iap);
  const purchases = await Iap.getAvailablePurchases();
  for (const p of purchases) {
    if (p.purchaseState === "purchased" && "isAcknowledgedAndroid" in p && p.isAcknowledgedAndroid === false) {
      await Iap.finishTransaction({ purchase: p, isConsumable: false }).catch(() => {});
    }
  }
  const pro = proFrom(purchases.map((p) => ({ productId: p.productId, state: p.purchaseState })));
  setPro(pro);
  return pro;
}

let started = false;

/** Run once when the app starts. Any failure leaves the app working in free mode, or with the Pro last saved. */
export function startBilling() {
  if (started || !Iap) return;
  started = true;
  void whenLoaded()
    .then(refreshPro)
    .catch(() => {});
}

type RawOffer = { basePlanIdAndroid?: string | null; offerTokenAndroid?: string | null; displayPrice?: string; pricingPhasesAndroid?: { pricingPhaseList?: { formattedPrice?: string }[] } | null };
type RawProduct = { id?: string; displayPrice?: string; subscriptionOffers?: RawOffer[] | null };

/** Loads the options and their prices from Google Play. */
export async function loadOffers() {
  if (!Iap || state.offers === "loading") return;
  set({ offers: "loading" });
  try {
    await connect(Iap);
    const [subs, once] = await Promise.all([
      Iap.fetchProducts({ skus: [PRO_SUBSCRIPTION], type: "subs" }),
      Iap.fetchProducts({ skus: [PRO_LIFETIME], type: "in-app" }),
    ]);
    const find = (list: unknown, id: string) => (Array.isArray(list) ? (list as RawProduct[]).find((p) => p.id === id) : undefined);
    const storeOffers: StoreOffer[] = (find(subs, PRO_SUBSCRIPTION)?.subscriptionOffers ?? []).map((o) => ({
      basePlanId: o.basePlanIdAndroid,
      offerToken: o.offerTokenAndroid,
      price: o.displayPrice ?? "",
      phasePrices: (o.pricingPhasesAndroid?.pricingPhaseList ?? []).map((ph) => ph.formattedPrice ?? "").filter(Boolean),
    }));
    const offers = offersFrom(storeOffers, find(once, PRO_LIFETIME)?.displayPrice);
    set({ offers: offers.length ? offers : "failed" });
  } catch {
    set({ offers: "failed" });
  }
}

/** Opens Google Play's purchase sheet for one option and resolves with how it ended. */
export async function buy(offer: Offer): Promise<BuyResult> {
  const iap = Iap;
  if (!iap || state.buying) return "failed";
  set({ buying: offer.id });
  try {
    await connect(iap);
    const done = new Promise<BuyResult>((resolve) => (settle = resolve));
    if (offer.id === "lifetime") {
      await iap.requestPurchase({ type: "in-app", request: { google: { skus: [PRO_LIFETIME] } } });
    } else {
      if (!offer.offerToken) return "failed";
      await iap.requestPurchase({
        type: "subs",
        request: { google: { skus: [PRO_SUBSCRIPTION], subscriptionOffers: [{ sku: PRO_SUBSCRIPTION, offerToken: offer.offerToken }] } },
      });
    }
    return await done;
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    if (code === iap.ErrorCode.UserCancelled) return "cancelled";
    if (code === iap.ErrorCode.AlreadyOwned) return (await refreshPro().catch(() => null)) ? "bought" : "failed";
    return "failed";
  } finally {
    settle = null;
    set({ buying: null });
  }
}

/** "Restore purchases": asks Google Play again. Resolves with what was found, or "failed" when it can't be reached. */
export async function restore(): Promise<ProSource | null | "failed"> {
  if (!Iap || state.restoring) return "failed";
  set({ restoring: true });
  try {
    await connect(Iap);
    await Iap.restorePurchases();
    return await refreshPro();
  } catch {
    return "failed";
  } finally {
    set({ restoring: false });
  }
}

/** Google Play's own page for cancelling or changing the subscription. */
export const manageUrl = (androidPackage: string) =>
  `https://play.google.com/store/account/subscriptions?sku=${PRO_SUBSCRIPTION}&package=${encodeURIComponent(androidPackage)}`;
