// What Cairn Pro is and who has it. Product ids here must match the ones created in Play Console.

/** The subscription, with a base plan per billing period. */
export const PRO_SUBSCRIPTION = "cairn_pro";
/** The one-time purchase. */
export const PRO_LIFETIME = "cairn_lifetime";

export type OfferId = "monthly" | "annual" | "lifetime";
export type ProSource = "subscription" | "lifetime";

/** A purchase as the store reports it for this Google account. */
export type OwnedPurchase = { productId: string; state: string };

/** Pro comes from an active subscription or the lifetime purchase; one still waiting for payment does not count. */
export function proFrom(purchases: OwnedPurchase[]): ProSource | null {
  const owns = (id: string) => purchases.some((p) => p.productId === id && p.state === "purchased");
  if (owns(PRO_LIFETIME)) return "lifetime";
  if (owns(PRO_SUBSCRIPTION)) return "subscription";
  return null;
}

/**
 * Whether Pro features are locked. An install that cannot sell Pro (from before purchases were added, or the
 * browser) locks nothing: nobody there could buy their way back in.
 */
export const isLocked = (canBuy: boolean, pro: ProSource | null) => canBuy && !pro;

/** Free allowance: one new AI training week in this many days. Pro has no limit. */
export const FREE_PLAN_DAYS = 30;

/** When the next free training week can be asked for, or null when one is available now. */
export function nextFreePlan(lastFreeAt: string | null | undefined, now: Date): Date | null {
  if (!lastFreeAt) return null;
  const last = new Date(lastFreeAt);
  if (Number.isNaN(last.getTime())) return null;
  const next = new Date(last);
  next.setDate(next.getDate() + FREE_PLAN_DAYS);
  return next > now ? next : null;
}

/** One way of buying a subscription base plan, as the store lists it. */
export type StoreOffer = { basePlanId?: string | null; offerToken?: string | null; price: string; phasePrices?: string[] };

export type Offer = {
  id: OfferId;
  title: string;
  /** The store's own formatted price with how often it is charged. */
  price: string;
  button: string;
  offerToken?: string;
};

const PLANS: { id: "monthly" | "annual"; title: string; every: string }[] = [
  { id: "monthly", title: "Monthly", every: "a month" },
  { id: "annual", title: "Yearly", every: "a year" },
];

/**
 * The options to show, built only from what the store returned: an option it did not return is left out, so a
 * price is never made up. A base plan with several offers shows its plain one, whose price is what gets charged.
 */
export function offersFrom(subscription: StoreOffer[], lifetimePrice: string | null | undefined): Offer[] {
  const out: Offer[] = [];
  for (const plan of PLANS) {
    const plain = subscription
      .filter((o) => o.basePlanId === plan.id && o.offerToken)
      .sort((a, b) => (a.phasePrices?.length ?? 1) - (b.phasePrices?.length ?? 1))[0];
    if (!plain) continue;
    const recurring = plain.phasePrices?.[plain.phasePrices.length - 1] || plain.price;
    if (!recurring) continue;
    out.push({ id: plan.id, title: plan.title, price: `${recurring} ${plan.every}`, button: "Subscribe", offerToken: plain.offerToken ?? undefined });
  }
  if (lifetimePrice) out.push({ id: "lifetime", title: "Lifetime", price: `${lifetimePrice} once`, button: "Buy" });
  return out;
}
