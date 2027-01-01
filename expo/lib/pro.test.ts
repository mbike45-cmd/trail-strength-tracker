import { describe, expect, it } from "bun:test";

import { isLocked, nextFreePlan, offersFrom, proFrom } from "./pro";

describe("who has Cairn Pro", () => {
  it("an active cairn_pro subscription gives Pro", () => {
    expect(proFrom([{ productId: "cairn_pro", state: "purchased" }])).toBe("subscription");
  });
  it("a cairn_lifetime purchase gives Pro", () => {
    expect(proFrom([{ productId: "cairn_lifetime", state: "purchased" }])).toBe("lifetime");
  });
  it("lifetime wins when both are owned", () => {
    expect(proFrom([{ productId: "cairn_pro", state: "purchased" }, { productId: "cairn_lifetime", state: "purchased" }])).toBe("lifetime");
  });
  it("nothing owned, another product, or a purchase still waiting for payment is free mode", () => {
    expect(proFrom([])).toBeNull();
    expect(proFrom([{ productId: "something_else", state: "purchased" }])).toBeNull();
    expect(proFrom([{ productId: "cairn_lifetime", state: "pending" }])).toBeNull();
  });
});

describe("locking Pro features", () => {
  it("locks them for someone without Pro where Pro can be bought", () => {
    expect(isLocked(true, null)).toBe(true);
  });
  it("unlocks them with a subscription or lifetime", () => {
    expect(isLocked(true, "subscription")).toBe(false);
    expect(isLocked(true, "lifetime")).toBe(false);
  });
  it("locks nothing on an install that cannot sell Pro", () => {
    expect(isLocked(false, null)).toBe(false);
  });
});

describe("free training weeks", () => {
  const now = new Date(2027, 0, 31, 12);
  it("the first one is available straight away", () => {
    expect(nextFreePlan(null, now)).toBeNull();
  });
  it("the next one waits 30 days", () => {
    expect(nextFreePlan(new Date(2027, 0, 2, 12).toISOString(), now)).toEqual(new Date(2027, 1, 1, 12));
    expect(nextFreePlan(new Date(2027, 0, 1, 12).toISOString(), now)).toBeNull();
  });
});

describe("options shown on Go Pro", () => {
  const monthly = { basePlanId: "monthly", offerToken: "m", price: "$4.99", phasePrices: ["$4.99"] };
  const annual = { basePlanId: "annual", offerToken: "a", price: "$39.99", phasePrices: ["$39.99"] };
  it("shows each option with the store's price", () => {
    expect(offersFrom([annual, monthly], "$79.99").map((o) => [o.id, o.price])).toEqual([
      ["monthly", "$4.99 a month"],
      ["annual", "$39.99 a year"],
      ["lifetime", "$79.99 once"],
    ]);
  });
  it("leaves out an option the store did not return instead of inventing a price", () => {
    expect(offersFrom([monthly], null).map((o) => o.id)).toEqual(["monthly"]);
    expect(offersFrom([], undefined)).toEqual([]);
  });
  it("shows the plain base plan and its recurring price when a trial offer exists too", () => {
    const trial = { basePlanId: "monthly", offerToken: "t", price: "Free", phasePrices: ["Free", "$4.99"] };
    const [offer] = offersFrom([trial, monthly], null);
    expect(offer?.offerToken).toBe("m");
    expect(offer?.price).toBe("$4.99 a month");
  });
});
