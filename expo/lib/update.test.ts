import { expect, test } from "bun:test";

import { storeLinks } from "./update";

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
