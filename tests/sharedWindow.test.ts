import test from "node:test";
import assert from "node:assert/strict";
import { sharedWindow } from "../src/features/beacons/sharedWindow";
import { activeAvailability } from "../src/features/beacons/availability";

const now = Date.parse("2026-06-12T17:00Z");
const free = { availability: "available", until: "2026-06-12T18:00Z" } as const;
test("a comparison ends with the first expiring friend", () => {
  assert.deepEqual(sharedWindow([free, { ...free, availability: "ending-soon", until: "2026-06-12T17:05Z" }], now),
    { until: now + 300000 });
});
test("private, expired, empty or busy selections never imply an overlap", () => {
  assert.equal(sharedWindow([], now), null);
  for (const availability of ["unknown", "unavailable"] as const)
    assert.equal(sharedWindow([free, { availability }], now), null);
  assert.equal(sharedWindow([free], now + 3600000), null);
  assert.equal(sharedWindow([{ ...free, until: "bad" }], now), null);
});
test("indefinite availability makes no future promise", () => {
  const availabilityDetail = activeAvailability({ availability: "available", availability_mode: "indefinite" }, now);
  assert.deepEqual(sharedWindow([free, { ...free, availabilityDetail }], now), { until: null });
});
