import type { Activity, Data, Presence } from "@/src/shared/types";
import { canReadActivityPreview, canReadBeaconActivity } from "./beaconModules";
import {
  eligibleCurrentBeacons,
  projectedOwnerRelationshipIsCurrent,
  visibleCurrentBeacon,
} from "./currentStatusBeacon";
import { isApprovedGoing, beaconRoleFor } from "./permissions";
import { findSnapshotRow } from "@/src/shared/snapshotRows";

export const isActivityNote = (activity: Activity) =>
  activity.mode === "solo" && activity.solo_purpose === "activity_note";
export const isStatusNote = (activity: Activity) =>
  activity.mode === "solo" && !isActivityNote(activity);
export const activeAt = (activity: Activity, now: number) =>
  activity.status === "scheduled" &&
  Date.parse(activity.starts_at) <= now &&
  Date.parse(activity.ends_at) > now;
export function ownActivityNote(data: Data, owner: string, now: number) {
  return data.activities
    .filter(
      (a) => a.owner_id === owner && isActivityNote(a) && activeAt(a, now),
    )
    .sort(
      (a, b) =>
        b.starts_at.localeCompare(a.starts_at) || a.id.localeCompare(b.id),
    )[0];
}
export function presenceFor(data: Data, owner: string): Presence | undefined {
  return data.presence && findSnapshotRow(data.presence, "owner_id", owner);
}
export type CurrentActivity = {
  activity: Activity;
  type: "activity_note" | "beacon";
  role?: "hosting" | "cohosting" | "going";
};
export function currentActivity(
  data: Data,
  owner: string,
  viewer: string | null,
  now: number,
): CurrentActivity | null {
  if (
    !viewer ||
    data.viewer_id !== viewer ||
    data.blocks.some(
      (b) =>
        (b.blocker_id === owner && b.blocked_id === viewer) ||
        (b.blocker_id === viewer && b.blocked_id === owner),
    )
  )
    return null;
  const presence = presenceFor(data, owner);
  if (presence?.sharing === false && owner !== viewer) return null;
  if (!data.is_demo && data.capabilities?.living_activity) {
    const projection = presence?.current_activity;
    if (!projection) return null;
    const activity = findSnapshotRow(data.activities, "id", projection.id);
    if (
      !activity ||
      !activeAt(activity, now) ||
      !canReadActivityPreview(data, activity, viewer)
    )
      return null;
    if (projection.type === "activity_note" && !isActivityNote(activity))
      return null;
    if (
      projection.type === "beacon" &&
      (activity.mode === "solo" ||
        !projection.role ||
        !projectedOwnerRelationshipIsCurrent(
          data,
          { owner_id: owner },
          activity,
          projection.role,
        ) ||
        (owner === viewer &&
          !eligibleCurrentBeacons(data, owner, now).some(
            (a) => a.id === activity.id,
          )))
    )
      return null;
    return { activity, type: projection.type, role: projection.role };
  }
  const status = data.activities
    .filter((a) => a.owner_id === owner && isStatusNote(a) && activeAt(a, now))
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))[0];
  if (presence?.show_current_beacon) {
    const ownerView = { ...data, viewer_id: owner };
    const options = eligibleCurrentBeacons(ownerView, owner, now);
    const selected = presence.current_beacon_id
      ? options.find((a) => a.id === presence.current_beacon_id)
      : options[0];
    if (selected) {
      if (
        owner !== viewer &&
        !canReadBeaconActivity(
          data,
          {
            ...selected,
            id: "presence-" + owner,
            owner_id: owner,
            mode: "solo",
            audience: presence.current_audience ?? "friends",
            audience_id: presence.current_audience_id ?? null,
          },
          viewer,
        )
      )
        return null;
      if (!canReadActivityPreview(data, selected, viewer)) return null;
      const role = beaconRoleFor(data, selected, owner);
      return {
        activity: selected,
        type: "beacon",
        role:
          role === "owner"
            ? "hosting"
            : role === "coowner"
              ? "cohosting"
              : "going",
      };
    }
  } else if (!presence) {
    const existing = visibleCurrentBeacon(data, status, viewer, now);
    if (existing) return { ...existing, type: "beacon" };
  }
  const note = ownActivityNote(data, owner, now);
  return note && canReadActivityPreview(data, note, viewer)
    ? { activity: note, type: "activity_note" }
    : null;
}

export function upNext(data: Data, owner: string | null, now: number) {
  return personalSchedule(data, owner, now).next;
}

const promotionWindow = 30 * 60_000;

export function personalSchedule(data: Data, owner: string | null, now: number) {
  if (!owner || data.viewer_id !== owner) return { next: null, priority: null, transition: Infinity };
  // Co-hosts, like other guests, must have an approved Going RSVP. Index just
  // this viewer's responses once rather than rescanning every guest per Beacon.
  const responses = new Map<string, Data["rsvps"][number]>();
  for (const row of data.rsvps) {
    if (row.user_id === owner && !responses.has(row.activity_id)) responses.set(row.activity_id, row);
  }
  let next: Activity | null = null;
  let live: Activity | null = null;
  let liveStart = Infinity;
  let earliest = Infinity;
  for (const activity of data.activities) {
    if (activity.mode === "solo" || activity.status !== "scheduled" ||
        (activity.plan_id && activity.plan_step && !activity.plan_started_at)) continue;
    if (activity.owner_id !== owner && !isApprovedGoing(activity, responses.get(activity.id))) continue;
    const start = Date.parse(activity.starts_at);
    if (!(Date.parse(activity.ends_at) > Math.max(start, now)) || start > earliest) continue;
    if (start <= now) {
      // Keep the first live commitment in place until it ends.
      if (start > liveStart || (start === liveStart && live && activity.id.localeCompare(live.id) >= 0)) continue;
      if (!canReadActivityPreview(data, activity, owner)) continue;
      live = activity;
      liveStart = start;
      continue;
    }
    if (start === earliest && next && activity.id.localeCompare(next.id) >= 0) continue;
    if (!canReadActivityPreview(data, activity, owner)) continue;
    next = activity;
    earliest = start;
  }
  const soon = earliest - now <= promotionWindow;
  return {
    next,
    priority: live ?? (soon ? next : null),
    transition: live ? Math.min(Date.parse(live.ends_at), earliest) : soon ? earliest : earliest - promotionWindow,
  };
}

export function activityNoteSeed(
  data: Data,
  owner: string | null,
  id: string | undefined,
  now: number,
) {
  if (!owner || data.viewer_id !== owner || !id) return undefined;
  const note = data.activities.find(
    (a) =>
      a.id === id &&
      a.owner_id === owner &&
      isActivityNote(a) &&
      activeAt(a, now),
  );
  return note && canReadActivityPreview(data, note, owner)
    ? {
        title: note.title,
        category: note.category,
        description: note.description ?? "",
        emoji: note.decoration_emoji,
      }
    : undefined;
}
