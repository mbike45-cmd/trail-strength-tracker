import { expect, test } from "bun:test";

import { shareMessage, storeLinks } from "./update";

test("Android opens the Play Store app on Cairn's page, with the web page as a fallback", () => {
  expect(storeLinks("android", "app.example.cairn")).toEqual({
    app: "market://details?id=app.example.cairn",
    web: "https://play.google.com/store/apps/details?id=app.example.cairn",
    store: "Google Play",
  });
});

test("there is no update button without a store page to open", () => {
  expect(storeLinks("android", undefined)).toBeNull();
  expect(storeLinks("ios", "app.example.cairn", "")).toBeNull();
  expect(storeLinks("ios", "app.example.cairn", "123")?.web).toBe("https://apps.apple.com/app/id123");
});

test("sharing Cairn sends the invitation with the Play Store link", () => {
  expect(shareMessage("https://play.google.com/store/apps/details?id=app.example.cairn")).toBe(
    "I'm logging my workouts and meals with Cairn — try it here: https://play.google.com/store/apps/details?id=app.example.cairn",
  );
});
