import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyData,
  type Activity,
  type BeaconDraft,
  type PlanningThread,
} from "../src/shared/types";
import { resolveMapContext, ordinaryPlanningPoints, mapContextCameraKind, planPathArrowheads } from "../src/features/maps/contextFilters";
import { readablePlanForActivity, readablePlanStopPosition } from "../src/features/beacons/screens/discoveryPlan";
import { showBeaconOnMap } from "../src/features/maps/mapDiscovery";

const activity = (id: string, index = 0): Activity => ({
  id,
  title: id,
  description: "",
  owner_id: "viewer",
  category: "Social",
  mode: "solo",
  status: "completed",
  starts_at: "2020-01-01T10:00:00Z",
  ends_at: "2020-01-01T11:00:00Z",
  timezone: "UTC",
  audience: "private",
  audience_id: null,
  approval_required: false,
  goal_id: null,
  habit_id: null,
  plan_id: "plan",
  plan_step_index: index,
  aspiration_ids: [],
});
const draft: BeaconDraft = {
  title: "Suggestion",
  description: "",
  category: "Social",
  mode: "squad",
  starts_at: "2020-01-01T10:00:00Z",
  ends_at: "2020-01-01T11:00:00Z",
  timezone: "UTC",
  approval_required: false,
  audience: "private",
  audience_id: null,
  target_count: null,
  label: "Cafe",
  latitude: 41.88,
  longitude: -87.63,
  online_url: null,
  aspiration_ids: [],
};
function fixture() {
  const data = emptyData();
  data.is_demo = true;
  data.viewer_id = "viewer";
  data.plans.push({
    id: "plan",
    owner_id: "viewer",
    squad_id: null,
    title: "Friday Night",
    description: "",
    timezone: "UTC",
    start_date: "2020-01-01",
    status: "scheduled",
    created_at: "",
  });
  data.activities = [activity("second", 1), activity("first", 0)];
  data.places = data.activities.map((row, index) => ({
    activity_id: row.id,
    label: row.title,
    latitude: 41.88 + index * 0.01,
    longitude: -87.63,
    online_url: null,
  }));
  return data;
}
function thread(kind: PlanningThread["kind"]): PlanningThread {
  return {
    id: "thread",
    owner_id: "viewer",
    coowner_ids: [],
    title: "Dinner",
    body: "",
    kind,
    audience: "private",
    audience_id: null,
    deadline_at: "",
    status: "resolved",
    payload: draft,
    winner_proposal_id: null,
    replaced_from_proposal_id: null,
    materialized_activity_id: null,
    created_at: "",
    resolved_at: null,
  };
}
test("Find a Time only creates a context pin for its authorized physical place", () => {
  const data = fixture();
  data.planning_threads.push(thread("time"));
  const focus = { kind: "thread", id: "thread" } as const;
  const context = resolveMapContext(data, "viewer", focus)!;
  assert.equal(context.label, "Find a Time: Dinner");
  data.planning_threads[0].title = "Find a time for dinner";
  assert.equal(resolveMapContext(data, "viewer", focus)?.label, "Find a time for dinner");
  assert.equal(context.points[0].planningPlace, "Cafe");
  assert.equal(context.points[0].planningKind, "time");
  assert.equal(resolveMapContext(data, "other", focus), null);
  data.planning_threads[0].payload = { ...draft, latitude: null, longitude: null };
  assert.deepEqual(resolveMapContext(data, "viewer", focus)?.points, []);
});

test("Plan context reveals permitted unavailable Beacons in order without altering normal discovery", () => {
  const data = fixture();
  assert.equal(showBeaconOnMap(data, data.activities[0], "viewer"), false);
  const view = resolveMapContext(data, "viewer", { kind: "plan", id: "plan" })!;
  assert.equal(view.label, "Plan: Friday Night");
  assert.deepEqual(
    view.activities.map((row) => row.id),
    ["first", "second"],
  );
  assert.deepEqual(
    view.paths[0],
    view.points.map(({ latitude, longitude, category }) => ({ latitude, longitude, category })),
  );
  assert.equal(showBeaconOnMap(data, data.activities[0], "viewer"), false);
});
test("hidden Plan steps never leak locations or connect the path across the gap", () => {
  const data = fixture();
  data.activities.push({ ...activity("hidden", 1), owner_id: "stranger" });
  data.activities[0].plan_step_index = 2;
  data.places.push({
    activity_id: "hidden",
    label: "Secret",
    latitude: 0,
    longitude: 0,
    online_url: null,
  });
  const view = resolveMapContext(data, "viewer", { kind: "plan", id: "plan" })!;
  assert.deepEqual(
    view.activities.map((row) => row.id),
    ["first", "second"],
  );
  assert.equal(view.paths.length, 0);
  assert.deepEqual(view.points.map(point => point.stopNumber), [1, 3]);
  assert.ok(view.points.every((point) => point.latitude !== 0));
});
test("context rechecks viewer and Plan access on every resolution", () => {
  const data = fixture();
  assert.equal(
    resolveMapContext(data, "another", { kind: "plan", id: "plan" }),
    null,
  );
  data.plans[0].owner_id = "stranger";
  assert.equal(
    resolveMapContext(data, "viewer", { kind: "plan", id: "plan" }),
    null,
  );
});

test("discovery Plan context requires the Beacon's exact linked, readable Plan", () => {
  const data = fixture();
  const beacon = data.activities[0];
  assert.equal(
    readablePlanForActivity(data, beacon, "viewer"),
    data.plans[0],
  );

  beacon.plan_id = "unrelated-plan";
  assert.equal(readablePlanForActivity(data, beacon, "viewer"), undefined);
  beacon.plan_id = data.plans[0].id;
  data.plans[0].owner_id = "stranger";
  assert.equal(readablePlanForActivity(data, beacon, "viewer"), undefined);
  data.plans[0].owner_id = "viewer";
  data.viewer_id = "another-viewer";
  assert.equal(readablePlanForActivity(data, beacon, "viewer"), undefined);
});

test("the card fraction follows the visible itinerary and excludes private stops", () => {
  const data = fixture();
  const [second, first] = data.activities;
  const plan = data.plans[0];
  second.plan_step_index = 2;
  data.activities.push({ ...activity("hidden", 1), owner_id: "stranger" });
  assert.deepEqual(readablePlanStopPosition(data, first, plan, "viewer"), { position: 1, total: 2 });
  assert.deepEqual(readablePlanStopPosition(data, second, plan, "viewer"), { position: 2, total: 2 });
  assert.equal(readablePlanStopPosition(data, data.activities[2], plan, "viewer"), undefined);
  assert.equal(readablePlanStopPosition(data, first, plan, "another"), undefined);
});

test("an explicit itinerary link can identify a Beacon without a legacy Plan ID", () => {
  const data = fixture();
  const beacon = data.activities[0];
  const plan = data.plans[0];
  beacon.plan_id = null;
  data.plan_stops = [{
    id: "stop", plan_id: plan.id, author_id: "viewer", position: 1, title: "",
    details: "", proposed_at: null, activity_id: beacon.id, thread_id: null,
    approval: "approved", state: "active", created_at: "",
  }];
  assert.equal(readablePlanForActivity(data, beacon, "viewer"), plan);
  data.plans.push({ ...plan, id: "second-plan" });
  data.plan_stops.push({ ...data.plan_stops[0], id: "other-stop", plan_id: "second-plan" });
  assert.equal(readablePlanForActivity(data, beacon, "viewer"), undefined);
});
for (const kind of ["vote", "draw"] as const)
  test(`${kind} suggestions retain draft identity and independent Beacon privacy`, () => {
    const data = fixture();
    data.planning_threads.push(thread(kind));
    data.activities.push({ ...activity("private"), owner_id: "stranger" });
    data.planning_proposals = [
      "draft",
      "denied",
      "virtual",
      "invalid",
      "blocked",
    ].map((id) => ({
      id,
      thread_id: "thread",
      author_id: id === "blocked" ? "stranger" : "viewer",
      payload: {
        ...draft,
        online_url: id === "virtual" ? "https://example.com" : null,
        latitude: id === "invalid" ? NaN : draft.latitude,
      },
      approved: true,
      disqualified_at: null,
      created_at: "",
      activity_id: id === "denied" ? "private" : null,
    }));
    data.blocks.push({
      blocker_id: "viewer",
      blocked_id: "stranger",
      created_at: "",
    });
    const view = resolveMapContext(data, "viewer", {
      kind: "thread",
      id: "thread",
    })!;
    assert.equal(view.label, `${kind === "vote" ? "Vote" : "Random Draw"}: Dinner`);
    assert.deepEqual(
      view.points.map((point) => point.id),
      ["proposal:draft"],
    );
    assert.equal(view.points[0].threadId, "thread");
    assert.equal(view.activities.length, 0);
    data.planning_threads[0].owner_id = "stranger";
    assert.equal(
      resolveMapContext(data, "viewer", { kind: "thread", id: "thread" }),
      null,
    );
  });
test("Ping context shows its permitted draft or converted Beacon, never a denied conversion fallback", () => {
  const data = fixture();
  data.planning_threads.push(thread("ping"));
  const filter = { kind: "thread" as const, id: "thread" };
  assert.equal(
    resolveMapContext(data, "viewer", filter)?.points[0].id,
    "ping:thread",
  );
  data.planning_threads[0].materialized_activity_id = "second";
  assert.equal(
    resolveMapContext(data, "viewer", filter)?.points[0].activityId,
    "second",
  );
  data.activities[0].owner_id = "stranger";
  assert.deepEqual(resolveMapContext(data, "viewer", filter)?.points, []);
});

test("ordinary Map shows authorized common meeting points and leaves distinct choices in focus", () => {
  const data = fixture();
  const now = Date.parse("2019-12-30T00:00:00Z");
  const deadline_at = "2019-12-31T00:00:00Z";
  data.planning_threads.push(
    { ...thread("ping"), deadline_at, status: "open" },
    { ...thread("vote"), id: "vote", deadline_at, status: "open" },
  );
  data.planning_proposals = ["one", "two"].map((id) => ({
    id, thread_id: "vote", author_id: "viewer", payload: { ...draft },
    approved: true, disqualified_at: null, created_at: "", activity_id: null,
  }));
  assert.deepEqual(ordinaryPlanningPoints(data, "viewer", now).map((point) => point.id), ["ping:thread", "vote:vote"]);
  data.planning_proposals[1].payload.longitude = -85;
  assert.deepEqual(ordinaryPlanningPoints(data, "viewer", now).map((point) => point.id), ["ping:thread"]);
  assert.equal(resolveMapContext(data, "viewer", { kind: "thread", id: "vote" })?.points.length, 2);
  data.planning_threads[0].materialized_activity_id = "second";
  assert.deepEqual(ordinaryPlanningPoints(data, "viewer", now), []);
  assert.deepEqual(ordinaryPlanningPoints(data, "different-account", now), []);
});

// Geometry checks cover sideways attachment and protected controls at both orientations.
import { mapCalloutLayout } from "../src/features/maps/mapCalloutLayout";
import { mapTooltip } from "../src/features/maps/tooltipConstants";
import { visibleBeaconLabels } from "../src/features/maps/markerIdentity";

test("Beacon names show for isolated pins and yield to nearby markers", () => {
  const beacon = { id: "beacon:solo", latitude: 0, longitude: 0 };
  const neighbor = { id: "person:friend", latitude: 0, longitude: 0.025 };
  const singleton = new Set([beacon.id]);
  assert.equal(visibleBeaconLabels([beacon], singleton, 11).size, 0);
  assert.equal(visibleBeaconLabels([beacon], singleton, 12).has(beacon.id), true);
  assert.equal(visibleBeaconLabels([beacon, neighbor], singleton, 12).size, 0);
  assert.equal(visibleBeaconLabels([beacon, neighbor], singleton, 15).has(beacon.id), true);
  assert.equal(visibleBeaconLabels([beacon], new Set(), 15).size, 0);
});

test("a clamped map preview keeps its pointer if the map pin is outside the card", () => {
  const bounds = { width: 320, height: 520, top: 164, bottom: 24 };
  const clearance = { above: 104, below: 18 };
  const anchor = { x: 50, y: 180 };
  assert.equal(mapCalloutLayout(anchor, bounds, 305, undefined, 16, 292, clearance).attached, false);
  assert.equal(mapCalloutLayout(anchor, bounds, 305, undefined, 16, 292, clearance, true).attached, true);
  assert.equal(mapCalloutLayout({ ...anchor, y: 300 }, bounds, 305, undefined, 16, 292, clearance, true).attached, false);
});
test("compact callouts stay above or below their markers and aim sideways after shifting", () => {
  const bounds = { width: 390, height: 700, top: 130, bottom: 24 };
  const above = mapCalloutLayout(
    { x: 360, y: 570 },
    bounds,
    240,
    undefined,
    16,
    mapTooltip.width,
  );
  assert.equal(above.above, true);
  assert.equal(above.attached, true);
  assert.equal(above.pointerTip + above.left, 360);
  assert.ok(above.top + 240 < 570);
  const below = mapCalloutLayout(
    { x: 110, y: 150 },
    bounds,
    240,
    undefined,
    16,
    mapTooltip.width,
  );
  assert.equal(below.above, false);
  assert.ok(below.top > 150);
  assert.ok(below.top + 240 <= 676);
});
test("callouts reserve the control rail only where they overlap it", () => {
  const bounds = {
    width: 390,
    height: 700,
    top: 130,
    bottom: 24,
    exclusionRight: 64,
    exclusionBottom: 290,
  };
  const nearControls = mapCalloutLayout(
    { x: 300, y: 150 },
    bounds,
    160,
    undefined,
    16,
    mapTooltip.width,
  );
  assert.ok(nearControls.left + nearControls.width <= 326);
  const away = mapCalloutLayout(
    { x: 200, y: 650 },
    bounds,
    160,
    undefined,
    16,
    mapTooltip.width,
  );
  assert.equal(away.width, mapTooltip.width);
});

test("short-screen previews use viewport space instead of clipping their actions", () => {
  const layout = mapCalloutLayout(
    { x: 46, y: 360 },
    { width: 320, height: 520, top: 164, bottom: 24 },
    244,
    undefined,
    16,
    mapTooltip.width,
  );
  assert.ok(layout.maxHeight >= 244);
  assert.ok(layout.top >= 164);
  assert.ok(layout.top + 244 <= 496);
  assert.equal(layout.attached, false);
});

test("Plan fits handle single, coincident and widely separated physical stops", () => {
  assert.equal(mapContextCameraKind([{latitude: 10, longitude: 20}]), "focus");
  assert.equal(mapContextCameraKind([{latitude: 10, longitude: 20}, {latitude: 10.00001, longitude: 20.00001}]), "focus");
  assert.equal(mapContextCameraKind([{latitude: 10, longitude: 20}, {latitude: -30, longitude: 60}]), "fit");
});

test("Plan arrows point toward consecutive stops and skip coincident stops and gaps", () => {
  const first = { latitude: 41, longitude: -87 };
  const east = { latitude: 41, longitude: -86.99, category: "Creative" as const };
  const north = { latitude: 41.01, longitude: -86.99, category: "Fitness" as const };
  const [eastLeg, northLeg, ...extra] = planPathArrowheads([
    [first, first, east],
    [east, north],
    [{ latitude: 42, longitude: -88 }],
  ]);
  assert.equal(extra.length, 0);
  assert.equal(eastLeg.category, "Creative");
  assert.equal(northLeg.category, "Fitness");
  const eastArrow = eastLeg.coordinates;
  const northArrow = northLeg.coordinates;
  assert.ok(eastArrow[1].longitude > eastArrow[0].longitude);
  assert.ok(eastArrow[1].longitude > eastArrow[2].longitude);
  assert.ok(northArrow[1].latitude > northArrow[0].latitude);
  assert.ok(northArrow[1].latitude > northArrow[2].latitude);
});
