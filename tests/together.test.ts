import test from "node:test";
import assert from "node:assert/strict";
import {
  demoPick,
  overlap,
  trustedFriends,
  windows,
} from "@/src/features/together/together";
import { makeDemo, DEMO_ID } from "@/src/shared/demo";
import { normalizeData, type Presence } from "@/src/shared/types";
const now = Date.parse("2026-12-31T23:48:00Z");
const data = normalizeData(makeDemo());
function status(owner_id: string, minutes: number): Presence {
  return {
    owner_id,
    sharing: true,
    current_activity: null,
    availability: "available",
    availability_until: new Date(now + minutes * 60000).toISOString(),
  };
}
test("Shared availability only uses the signed-in viewer’s unblocked, consenting friends", () => {
  const snapshot = {
    ...data,
    presence: [status(DEMO_ID, 30), status("maya", 20), status("stranger", 60)],
  };
  assert.equal(windows(snapshot, "maya", now).size, 0);
  const list = [...windows(snapshot, DEMO_ID, now).values()];
  assert.equal(list.length, 2);
  assert.deepEqual(overlap(list, now), {
    start: now + 120000,
    end: now + 1200000,
    minutes: 18,
  });
  assert.equal(overlap(list, now + 1100000), null);
  assert.equal(
    windows(
      { ...snapshot, blocks: [{ blocker_id: "maya", blocked_id: DEMO_ID }] },
      DEMO_ID,
      now,
    ).size,
    1,
  );
  for (const change of [
    { sharing: false },
    { availability: "busy" as const },
    { availability_until: null },
    { availability_until: new Date(now).toISOString() },
  ]) {
    assert.equal(
      windows(
        { ...data, presence: [{ ...status("maya", 20), ...change }] },
        DEMO_ID,
        now,
      ).size,
      0,
    );
  }
});
test("Demo mutual picks are viewer scoped, reversible and never inferred from removed friendships", () => {
  assert.throws(() => demoPick(data, DEMO_ID, "stranger", "walk", true));
  assert.equal(trustedFriends(data, "maya").length, 0);
  const first = demoPick(data, DEMO_ID, "maya", "movie", true);
  assert.equal(first.demo_picks[0].matched, false);
  const second = demoPick(first, DEMO_ID, "maya", "coffee", true);
  assert.equal(second.demo_picks[1].matched, true);
  assert.deepEqual(
    demoPick(second, DEMO_ID, "maya", "coffee", false).demo_picks,
    first.demo_picks,
  );
});
