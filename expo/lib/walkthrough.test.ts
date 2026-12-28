import { describe, expect, it } from "bun:test";

import { WALKTHROUGH, walkthroughSeenOnLoad } from "./walkthrough";

describe("walkthrough", () => {
  it("shows on the first open after install", () => {
    expect(walkthroughSeenOnLoad(null)).toBe(false);
  });
  it("never shows again once seen", () => {
    expect(walkthroughSeenOnLoad({ walkthroughSeen: true })).toBe(true);
  });
  it("does not interrupt someone who already used the app before it existed", () => {
    expect(walkthroughSeenOnLoad({})).toBe(true);
  });
  it("has four screens", () => {
    expect(WALKTHROUGH.map((s) => s.title)).toEqual(["Welcome to Cairn", "Log any workout", "Plan and log meals", "You're ready"]);
  });
});
