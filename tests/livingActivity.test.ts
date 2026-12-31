import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_ID, demoAction, makeDemo } from "../src/shared/demo";
import {
  currentActivity,
  ownActivityNote,
  personalSchedule,
  upNext,
} from "../src/features/beacons/livingActivity";

test("Home promotes one confirmed Beacon from 30 minutes before start until its end", () => {
  const data = makeDemo();
  const now = Date.now();
  const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
  const hosted = {
    ...data.activities[0], id: "hosted", owner_id: DEMO_ID, mode: "squad" as const,
    status: "scheduled" as const, audience: "friends" as const, plan_id: null, plan_step: null,
    starts_at: at(30), ends_at: at(90),
  };
  const guest = { ...hosted, id: "guest", owner_id: "friend", mode: "invite" as const,
    approval_required: true, starts_at: at(35), ends_at: at(100) };
  data.activities = [guest, hosted, { ...hosted, id: "solo", mode: "solo", starts_at: at(-1) },
    { ...hosted, id: "cancelled", status: "completed", starts_at: at(-1) }];
  data.rsvps = [{ activity_id: guest.id, user_id: DEMO_ID, status: "going", approved: true }];
  const schedule = (time: number) => personalSchedule(data, DEMO_ID, time);
  assert.equal(schedule(now - 1).priority, null);
  assert.equal(schedule(now - 1).transition, now);
  assert.equal(schedule(now).priority?.id, hosted.id);
  assert.equal(schedule(Date.parse(at(30))).next?.id, guest.id);
  assert.equal(schedule(Date.parse(at(89))).priority?.id, hosted.id);
  assert.equal(schedule(Date.parse(at(90))).priority?.id, guest.id);
  assert.equal(schedule(Date.parse(at(100))).priority, null);
  assert.equal(personalSchedule(data, "friend", now).priority, null);
  data.rsvps[0].approved = false;
  assert.equal(schedule(Date.parse(at(90))).priority, null);
  data.rsvps[0].status = "interested";
  assert.equal(schedule(Date.parse(at(90))).priority, null);
});
import { liveOwnedStatuses } from "../src/features/beacons/components/feed/statusActions";
import { normalizeData } from "../src/shared/types";
import { activeAvailability, availabilityEnd } from "../src/features/beacons/availability";

test("availability arcs use authoritative duration and warm only near expiry", () => {
  const start = Date.parse("2026-11-24T16:00:00Z");
  const end = availabilityEnd("1 hour", start)!;
  const timed = { availability: "available", availability_until: end, availability_started_at: new Date(start).toISOString() } as const;
  assert.equal(activeAvailability(timed, start + 1800000)?.progress, 0.5);
  assert.equal(activeAvailability(timed, start + 1800000)?.arcColor, "#79DDB0");
  assert.notEqual(activeAvailability(timed, start + 3540000)?.arcColor, "#79DDB0");
  assert.equal(activeAvailability({ ...timed, availability: "busy" }, Date.parse(end)), null);
  assert.equal(activeAvailability({ ...timed, availability_started_at: null }, start)?.progress, null);
  assert.equal(activeAvailability({ availability: "available", availability_mode: "indefinite" }, start)?.progress, 1);
  assert.throws(() => availabilityEnd("Custom", start, "2026-11-26T16:00:00Z"), /next 24 hours/);
});
import {
  publishPlanningSession,
  type PlanningCreationSession,
} from "../src/features/planning/creationSession";

const payload = () => ({
  title: "Shooting hoops",
  description: "Practicing",
  category: "Fitness",
  audience: "friends",
  audience_id: null,
  timezone: "UTC",
  ends_at: new Date(Date.now() + 3600000).toISOString(),
  label: "Campus Courts",
});
test("ordinary Status save/clear, independent availability, and note editing preserve the other purpose", () => {
  let data = makeDemo();
  data = demoAction(data, "save_activity_note", payload());
  const note = ownActivityNote(data, DEMO_ID, Date.now())!;
  data = demoAction(data, "save_status_note", {
    title: "Personal message",
    available: true,
  });
  assert.equal(
    data.places.find((p) => p.activity_id === note.id)?.label,
    "Campus Courts",
  );
  assert.ok(ownActivityNote(data, DEMO_ID, Date.now()));
  assert.notEqual(liveOwnedStatuses(data, DEMO_ID, Date.now())[0]?.id, note.id);
  data = demoAction(data, "update_presence", { availability: null });
  assert.equal(
    data.activities.find((a) => a.id === note.id)?.title,
    "Shooting hoops",
  );
  assert.ok(
    data.activities.some(
      (a) => a.title === "Personal message" && a.status === "scheduled",
    ),
  );
  data = demoAction(data, "save_activity_note", {
    ...payload(),
    id: note.id,
    title: "Practicing free throws",
  });
  assert.equal(ownActivityNote(data, DEMO_ID, Date.now())?.id, note.id);
  assert.throws(
    () => demoAction(data, "save_activity_note", payload()),
    /Edit or end/,
  );
  data = demoAction(data, "clear_status_notes", {});
  assert.equal(ownActivityNote(data, DEMO_ID, Date.now())?.id, note.id);
});
test("live sharing supersedes once; disabling it cannot resurrect the old note", () => {
  let data = demoAction(makeDemo(), "save_activity_note", payload());
  const note = ownActivityNote(data, DEMO_ID, Date.now())!;
  const live = {
    ...data.activities[0],
    id: "own-live",
    owner_id: DEMO_ID,
    mode: "squad" as const,
    status: "scheduled" as const,
    audience: "friends" as const,
    starts_at: new Date(Date.now() - 1000).toISOString(),
    ends_at: new Date(Date.now() + 3600000).toISOString(),
    plan_id: null,
    plan_step: null,
  };
  data.activities.push(live);
  // Hosting alone does not constitute permission to broadcast attendance.
  assert.equal(
    currentActivity(data, DEMO_ID, DEMO_ID, Date.now())?.type,
    "activity_note",
  );
  data = demoAction(data, "update_presence", {
    show_current_beacon: true,
    current_beacon_id: live.id,
  });
  assert.equal(
    currentActivity(data, DEMO_ID, DEMO_ID, Date.now())?.activity.id,
    live.id,
  );
  assert.equal(
    data.activities.find((a) => a.id === note.id)?.status,
    "completed",
  );
  data = demoAction(data, "update_presence", { show_current_beacon: false });
  assert.equal(currentActivity(data, DEMO_ID, DEMO_ID, Date.now()), null);
});
test("hosted projections never fall back to a readable note behind an inaccessible owner selection", () => {
  let data = normalizeData(makeDemo());
  data = demoAction(data, "save_activity_note", payload());
  data.is_demo = false;
  data.capabilities = { living_activity: true };
  data.presence = [
    {
      owner_id: DEMO_ID,
      sharing: true,
      availability: null,
      current_activity: null,
    },
  ];
  assert.equal(currentActivity(data, DEMO_ID, DEMO_ID, Date.now()), null);
  data.presence[0].current_activity = { type: "beacon", id: "inaccessible" };
  assert.equal(currentActivity(data, DEMO_ID, DEMO_ID, Date.now()), null);
  assert.equal(
    currentActivity(data, DEMO_ID, "different-account", Date.now()),
    null,
  );
});
test("Up Next is owner-only and retains a future Beacon when it is featured", () => {
  let data = makeDemo();
  const now = Date.now();
  const upcoming = {
    ...data.activities[0],
    id: "next-own",
    owner_id: DEMO_ID,
    mode: "squad" as const,
    status: "scheduled" as const,
    audience: "friends" as const,
    starts_at: new Date(now + 600000).toISOString(),
    ends_at: new Date(now + 3600000).toISOString(),
    plan_id: null,
    plan_step: null,
  };
  data.activities = [upcoming];
  data.planning_threads = [];
  assert.equal(upNext(data, DEMO_ID, now)?.id, upcoming.id);
  data = demoAction(data, "save_status_note", {
    title: "",
    status_attachment: { type: "beacon", id: upcoming.id },
    status_presentation: "activity_only",
  });
  assert.equal(upNext(data, DEMO_ID, Date.now())?.id, upcoming.id);
  assert.equal(upNext(data, "another-person", Date.now()), null);
});
test("Council retries retain the decision and completed options after a partial failure", async () => {
  const session: PlanningCreationSession = {};
  const calls: string[] = [];
  let fail = true;
  let counter = 0;
  const act = async (action: string, value: Record<string, unknown>) => {
    calls.push(
      action +
        ":" +
        String((value.payload as Record<string, unknown>)?.title ?? ""),
    );
    if (action === "create_planning_thread") return { id: "decision" };
    assert.equal(value.approve_if_manager, true);
    if ((value.payload as Record<string, unknown>).title === "Second" && fail) {
      fail = false;
      throw new Error("Interrupted");
    }
    return { id: "proposal-" + ++counter };
  };
  const options = [{ title: "First" }, { title: "Second" }] as any;
  await assert.rejects(
    publishPlanningSession(session, { title: "Council" }, options, act, () =>
      String(++counter),
    ),
    /Interrupted/,
  );
  const id = await publishPlanningSession(
    session,
    { title: "Changed after failure" },
    [],
    act,
    () => String(++counter),
  );
  assert.equal(id, "decision");
  assert.equal(
    calls.filter((c) => c.startsWith("create_planning_thread")).length,
    1,
  );
  assert.equal(
    calls.filter((c) => c === "add_council_proposal:First").length,
    1,
  );
  assert.equal(
    calls.filter((c) => c === "add_council_proposal:Second").length,
    2,
  );
  assert.equal(session.attempt?.payload.title, "Council");
});
