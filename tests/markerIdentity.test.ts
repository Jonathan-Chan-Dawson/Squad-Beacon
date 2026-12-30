import test from "node:test";
import assert from "node:assert/strict";
import { makeDemo, DEMO_ID } from "../src/shared/demo";
import {
  markerIdentity,
  prepareMapIdentity,
  beaconMarkerState,
  beaconPinEmphasis,
  beaconMarkerSlots,
  beaconMarkerColor,
  beaconGlyphSize,
  visibleMapLabels,
  markerStateLabel,
  EMPTY_MARKER_STATE,
} from "../src/features/maps/markerIdentity";
import { isBeaconLive } from "../src/features/beacons/beaconLive";
import { ClusterArtworkCache } from "../src/features/maps/clusterArtwork";
import type { Activity } from "../src/shared/types";

test("mint Drop-in signals are limited to live Beacons", () => {
  const state = { ...EMPTY_MARKER_STATE, owned: true, live: true, lifecycle: "live" as const };
  assert.equal(beaconMarkerColor({ ...state, dropIn: true }), "#76E6C7");
  assert.notEqual(beaconMarkerColor(state), "#76E6C7");
  assert.notEqual(beaconMarkerColor({ ...state, dropIn: true, lifecycle: "cancelled" }), "#76E6C7");
  assert.notEqual(beaconMarkerColor({ ...state, dropIn: true, live: false, lifecycle: "ended" }), "#76E6C7");
});

test("marker identity fails closed across viewer snapshots", () => {
  const data = makeDemo();
  assert.equal(
    markerIdentity(data, data.activities[0], "another-viewer"),
    null,
  );
  assert.equal(markerIdentity(data, data.activities[0], null), null);
});
test("community hosting identity remains independent of the Beacon audience", () => {
  const data = makeDemo();
  const activity = data.activities.find(
    (row) => row.owner_id === DEMO_ID && row.mode !== "solo",
  )!;
  assert.ok(activity);
  activity.audience = "friends";
  data.activity_social_links = [
    {
      activity_id: activity.id,
      entity_type: "space",
      entity_id: "network",
      created_by: DEMO_ID,
      created_at: new Date().toISOString(),
    },
  ];
  assert.equal(markerIdentity(data, activity, DEMO_ID)?.label, "Organization");
  data.activity_social_links[0].entity_type = "organization";
  assert.equal(markerIdentity(data, activity, DEMO_ID)?.label, "Network");
});

function fixture() {
  const data = makeDemo();
  const now = Date.parse("2026-11-03T12:00:00Z");
  const activity: Activity = {
    ...data.activities.find((a) => a.mode !== "solo")!,
    id: "marker-test",
    owner_id: "marker-friend",
    mode: "open",
    audience: "friends",
    status: "scheduled",
    starts_at: new Date(now - 1000).toISOString(),
    ends_at: new Date(now + 60_000).toISOString(),
    plan_id: null,
    plan_step: undefined,
  };
  data.activities.push(activity);
  data.rsvps.push({
    ...data.rsvps[0],
    activity_id: activity.id,
    user_id: DEMO_ID,
    status: "going",
    approved: true,
  });
  data.friendships.push({
    sender_id: DEMO_ID,
    recipient_id: activity.owner_id,
    status: "accepted",
  } as (typeof data.friendships)[number]);
  data.beacon_favorites.push({
    owner_id: DEMO_ID,
    activity_id: activity.id,
    created_at: new Date(now).toISOString(),
  });
  return { data, activity, now };
}

test("marker states coexist independently of community hosting and expose accessible descriptions", () => {
  const { data, activity, now } = fixture();
  data.activity_social_links.push({
    activity_id: activity.id,
    entity_type: "space",
    entity_id: "community",
    created_by: DEMO_ID,
    created_at: new Date(now).toISOString(),
  });
  const state = beaconMarkerState(
    data,
    activity,
    prepareMapIdentity(data, DEMO_ID),
    now,
  );
  assert.deepEqual({owned: state.owned, saved: state.saved, friendHosted: state.friendHosted, squadHosted: state.squadHosted, live: state.live, participatingLive: state.participatingLive, interest: state.interest}, {
    owned: false,
    saved: true,
    friendHosted: true,
    squadHosted: false,
    live: true,
    participatingLive: true,
    interest: true,
  });
  assert.equal(markerStateLabel(state), "Saved, Matches your interests, Friend-hosted, Live, Going, 2 confirmed participants");
  activity.owner_id = DEMO_ID;
  const owned = beaconMarkerState(
    data,
    activity,
    prepareMapIdentity(data, DEMO_ID),
    now,
  );
  assert.equal(owned.owned, true);
  assert.equal(owned.saved, true); // Saved state survives; rendering suppresses its redundant badge.
  assert.match(markerStateLabel(owned), /Your Beacon, Saved/);
});

test("selection and live status preserve the relationship's projector hue and size", () => {
  const { data, activity, now } = fixture();
  const state = () => beaconMarkerState(data, activity, prepareMapIdentity(data, DEMO_ID), now);
  const live = beaconPinEmphasis(state(), false, "#FF9999")!;
  const selected = beaconPinEmphasis(state(), true, "#FF9999")!;
  assert.deepEqual(selected, live);
  assert.equal(live.color, "#FFD462");

  activity.approval_required = true;
  data.rsvps.find((row) => row.activity_id === activity.id)!.approved = false;
  assert.equal(state().participatingLive, false);
  assert.equal(beaconPinEmphasis(state(), false, "#FF9999"), null);
  assert.equal(beaconMarkerColor(state()), "#77B9FA");

  data.is_demo = false;
  activity.viewer_can_access = true;
  data.friendships = [];
  data.activity_social_links.push({
    activity_id: activity.id,
    entity_type: "squad",
    entity_id: "lighting-squad",
    created_by: activity.owner_id,
    created_at: new Date(now).toISOString(),
  });
  assert.equal(state().squadHosted, false);
  data.squad_members.push({ squad_id: "lighting-squad", user_id: DEMO_ID, role: "member" });
  assert.equal(state().squadHosted, true);
  assert.equal(beaconMarkerColor({ ...state(), friendHosted: true }), "#68D6A2");
  assert.equal(beaconPinEmphasis(state(), false, "#FF9999"), null);

  activity.owner_id = DEMO_ID;
  assert.equal(state().participatingLive, true);
  activity.starts_at = new Date(now + 60_000).toISOString();
  assert.equal(state().participatingLive, false);
  const owned = beaconPinEmphasis(state(), false, "#FF9999")!;
  assert.equal(owned.level, 1);
  assert.equal(owned.color, "#FFB547");
  assert.deepEqual([selected, live, owned].map(({ beamHeight }) => beamHeight), [24, 24, 24]);
  assert.equal(beaconPinEmphasis({ ...state(), lifecycle: "ended" }, true, "#FF9999"), null);
});

test("badges and nearby labels make room for the highest-priority identity", () => {
  const state = { ...EMPTY_MARKER_STATE, owned: true, friendHosted: true, saved: true, interest: true, live: true };
  const slots = (props: Parameters<typeof beaconMarkerSlots>[1]) =>
    Object.fromEntries(beaconMarkerSlots(state, props).map(({ slot, kind }) => [slot, kind]));
  assert.deepEqual(slots({ size: 40, street: true }), { identity: "ownership", saved: "saved", lifecycle: "live" });
  assert.deepEqual(slots({ size: 40, street: true, selected: true }), { identity: "ownership", saved: "saved", lifecycle: "live" });
  assert.deepEqual(slots({ size: 40, street: true, selected: true, count: true }), { identity: "ownership", lifecycle: "live" });
  assert.deepEqual(slots({ size: 40, street: true, selected: true, crowded: true }), { identity: "ownership", lifecycle: "live" });
  assert.deepEqual(slots({ size: 32, petal: true }), { identity: "ownership" });
  const saved = beaconMarkerSlots({ ...EMPTY_MARKER_STATE, saved: true }, { size: 40, street: true });
  assert.deepEqual(saved.map(({ slot, kind, left, diameter, glyphSize }) => [slot, kind, left, diameter, glyphSize]), [["saved", "saved", 26, 14, 11]]);
  assert.equal(beaconMarkerSlots(state, { size: 60, street: true })[0]?.diameter, 14);
  assert.deepEqual([30, 40, 44, 66].map(beaconGlyphSize), [16, 21, 23, 30]);
  const points = [
    { id: "beacon:owned", kind: "beacon" as const, latitude: 41.88, longitude: -87.64 },
    { id: "person:chosen", kind: "person" as const, latitude: 41.88, longitude: -87.64 },
  ];
  const ids = new Set(points.map((point) => point.id));
  assert.equal(visibleMapLabels(points, ids, 14, () => 3).size, 0);
  assert.deepEqual([...visibleMapLabels(points, ids, 14, () => 1)], ["beacon:owned"]);
  assert.equal(visibleMapLabels(points, ids, 12.1, () => 1, [], "atmosphere").size, 0);
  assert.deepEqual([...visibleMapLabels(points, ids, 13, (id) => id === "person:chosen" ? 0 : 1)], ["person:chosen"]);
  const obstacles = [{ ...points[0], id: "cluster", size: 72 }];
  assert.equal(visibleMapLabels(points, ids, 14, () => 1, obstacles).size, 0);
  assert.deepEqual([...visibleMapLabels(points, ids, 14, id => id === "person:chosen" ? 0 : 1, obstacles)], ["person:chosen"]);
});

test("marker lookups fail closed across accounts, unreadable Beacons and blocked hosts", () => {
  const { data, activity, now } = fixture();
  assert.deepEqual(
    beaconMarkerState(data, activity, prepareMapIdentity(data, null), now),
    EMPTY_MARKER_STATE,
  );
  assert.deepEqual(
    beaconMarkerState(data, activity, prepareMapIdentity(data, "another"), now),
    EMPTY_MARKER_STATE,
  );
  const oldLookup = prepareMapIdentity(data, DEMO_ID);
  data.viewer_id = "another";
  assert.deepEqual(
    beaconMarkerState(data, activity, oldLookup, now),
    EMPTY_MARKER_STATE,
  );
  data.viewer_id = DEMO_ID;
  data.blocks.push({
    blocker_id: DEMO_ID,
    blocked_id: activity.owner_id,
  } as (typeof data.blocks)[number]);
  assert.deepEqual(
    beaconMarkerState(data, activity, prepareMapIdentity(data, DEMO_ID), now),
    EMPTY_MARKER_STATE,
  );
  data.blocks = [];
  data.rsvps = [];
  activity.mode = "invite";
  data.friendships = [];
  assert.deepEqual(
    beaconMarkerState(data, activity, prepareMapIdentity(data, DEMO_ID), now),
    EMPTY_MARKER_STATE,
  );
});

test("local blocks and exclusions suppress identity before a hosted snapshot refresh", () => {
  const { data, activity, now } = fixture();
  data.is_demo = false;
  activity.viewer_can_access = true;
  const state = () =>
    beaconMarkerState(data, activity, prepareMapIdentity(data, DEMO_ID), now);
  assert.equal(state().saved, true);
  data.blocks.push({
    blocker_id: activity.owner_id,
    blocked_id: DEMO_ID,
  } as (typeof data.blocks)[number]);
  assert.deepEqual(state(), EMPTY_MARKER_STATE);
  data.blocks = [];
  data.activity_exclusions.push({
    activity_id: activity.id,
    user_id: DEMO_ID,
  } as (typeof data.activity_exclusions)[number]);
  assert.deepEqual(state(), EMPTY_MARKER_STATE);
});

test("canonical live predicate respects time boundaries and explicit Plan lifecycle", () => {
  const { activity, now } = fixture();
  assert.equal(isBeaconLive(activity, now), true);
  assert.equal(
    isBeaconLive(activity, Date.parse(activity.starts_at) - 1),
    false,
  );
  assert.equal(isBeaconLive(activity, Date.parse(activity.starts_at)), true);
  assert.equal(isBeaconLive(activity, Date.parse(activity.ends_at)), false);
  for (const status of ["cancelled", "completed"] as const)
    assert.equal(isBeaconLive({ ...activity, status }, now), false);
  assert.equal(isBeaconLive({ ...activity, mode: "solo" }, now), false);
  assert.equal(isBeaconLive({ ...activity, starts_at: "invalid" }, now), false);
  assert.equal(isBeaconLive({ ...activity, ends_at: "invalid" }, now), false);
  for (const start_mode of ["manual", "after_previous"] as const) {
    const child = {
      ...activity,
      plan_id: "plan",
      plan_step: { start_mode, end_mode: "manual" },
      plan_started_at: null,
    } as Activity;
    assert.equal(isBeaconLive(child, now), false);
    child.plan_started_at = child.starts_at;
    assert.equal(isBeaconLive(child, now), true);
    child.status = "completed";
    assert.equal(isBeaconLive(child, now), false);
  }
});

test("cluster artwork revisions change on identity changes, reuse stable updates and clear on viewer switch", () => {
  const { data, activity, now } = fixture();
  const cache = new ClusterArtworkCache();
  const points = [
    {
      id: `beacon:${activity.id}`,
      kind: "beacon" as const,
      latitude: 41.88,
      longitude: -87.64,
    },
  ];
  const build = (clock = now, viewer = DEMO_ID) =>
    cache
      .build(points, data.activities, [], [], [], data, viewer, clock)
      .get(points[0].id)!;
  const first = build();
  assert.equal(build(now + 1000), first);
  data.beacon_favorites = [];
  const unsaved = build();
  assert.notEqual(unsaved.visualRevision, first.visualRevision);
  assert.equal(unsaved.markerState.saved, false);
  data.friendships = [];
  const unfriended = build();
  assert.notEqual(unfriended.visualRevision, unsaved.visualRevision);
  assert.equal(unfriended.markerState.friendHosted, false);
  assert.equal(build(Date.parse(activity.ends_at)).markerState.live, false);
  assert.deepEqual(build(now, "another").markerState, EMPTY_MARKER_STATE);
});
