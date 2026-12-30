import assert from "node:assert/strict";
import test from "node:test";
import { makeDemo } from "../src/shared/demo";
import { creationHandoffParams, suggestedActivityMinutes, suggestedActivityTitle } from "../src/features/beacons/createHandoff";
import { DROP_IN_TITLE_LIMIT, dropInLabel, dropInTitle, isDropIn } from "../src/features/dropIn/dropIn";
import { resolveActivityEndAt, resolveCreationStartAt } from "../src/features/beacons/createTiming";

test("Drop-in titles keep one marker across edits and exclude activity notes", () => {
  const record = makeDemo().activities.find(activity => activity.mode === "squad")!;
  const title = dropInTitle(" Coffee on the patio ");
  assert.equal(title, "Drop-in · Coffee on the patio");
  assert.equal(dropInTitle(title), title);
  assert.equal(dropInLabel(title), "Coffee on the patio");
  assert.equal(isDropIn({ ...record, title }), true);
  assert.equal(isDropIn({ ...record, title, mode: "solo" }), false);
  assert.equal(isDropIn({ ...record, title: "Drop-in basketball" }), false);
  assert.throws(() => dropInTitle("Drop-in · "));
  assert.throws(() => dropInTitle("x".repeat(DROP_IN_TITLE_LIMIT + 1)));
  assert.equal(dropInTitle("x".repeat(DROP_IN_TITLE_LIMIT)).length, 120);
});

test("Now-based drafts use the posting instant for their full duration", () => {
  const now = Date.parse("2030-01-02T02:00:00Z");
  const start = resolveCreationStartAt("Now", "2020-01-01T01:30:00Z", now);
  assert.equal(start, now);
  assert.equal(resolveActivityEndAt(start, "30 min", ""), "2030-01-02T02:30:00.000Z");
});

test("overlap handoffs preserve the title and real elapsed minutes across DST", () => {
  const context = creationHandoffParams({
    prefillTitle: " Coffee ", startsAt: "2030-03-10T01:30:00-06:00", endsAt: "2030-03-10T03:15:00-05:00",
    inviteeIds: '["friend"]',
  });
  assert.equal(suggestedActivityTitle(context.prefillTitle), "Coffee");
  assert.equal(context.inviteeIds, '["friend"]');
  assert.equal(suggestedActivityMinutes(context.startsAt, context.endsAt), 45);
  assert.equal(suggestedActivityMinutes(context.endsAt, context.startsAt), undefined);
  assert.equal(suggestedActivityMinutes(context.startsAt, "invalid"), undefined);
  assert.equal(suggestedActivityTitle("x".repeat(121)), "");
});
