import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PROFILE } from "../extension/shared/profile.js";
import { profileValue } from "../extension/shared/profile-matcher.js";

test("matches profile names and contact facts deterministically", () => {
  const profile = { ...DEFAULT_PROFILE, firstName: "Ada", lastName: "Lovelace", email: "ada@example.test" };
  assert.equal(profileValue({ label: "First name" }, profile), "Ada");
  assert.equal(profileValue({ label: "Email address" }, profile), "ada@example.test");
});

test("uses the current education entry for a matching graduation question", () => {
  const profile = {
    ...DEFAULT_PROFILE,
    education: [
      { institution: "Current University", currentlyStudying: true, endDate: "2027-06-01" },
      { institution: "Previous College", endDate: "2022-06-01" }
    ]
  };
  assert.equal(profileValue({ label: "Expected graduation date" }, profile), "2027-06-01");
});

test("does not map unsupported education questions to an unrelated profile field", () => {
  assert.equal(profileValue({ label: "Education level" }, DEFAULT_PROFILE), "");
});
