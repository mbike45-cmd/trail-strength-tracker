import { expect, test } from "bun:test";

import { passwordChangeProblem } from "./password";

test("a new password needs the current one", () => {
  expect(passwordChangeProblem("", "longenough1")).not.toBe("");
});

test("a new password has at least 8 characters", () => {
  expect(passwordChangeProblem("oldpassword", "1234567")).not.toBe("");
  expect(passwordChangeProblem("oldpassword", "12345678")).toBe("");
});

test("a new password differs from the current one", () => {
  expect(passwordChangeProblem("samepassword", "samepassword")).not.toBe("");
});
