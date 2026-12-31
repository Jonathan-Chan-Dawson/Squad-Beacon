import type { Data, Profile } from "@/src/shared/types";
import { eligibleCreationInvitees } from "../beacons/createHandoff";
import { canViewProfile } from "../profile/privacy";
import { activeAvailability } from "../beacons/availability";
import { matchesSearch } from "@/src/shared/search";
import {
  selectListPeople,
  type PeopleListSelection,
} from "../people/privateLists";

export const ideas = { coffee: "Coffee", walk: "A walk", movie: "A movie" };
export type Idea = keyof typeof ideas;
export type PickRow = { friend_id: string; idea: Idea; matched: boolean };

export function trustedFriends(data: Data, viewer: string) {
  if (!viewer || viewer !== data.viewer_id) return [];
  const people = new Map(data.profiles.map((profile) => [profile.id, profile]));
  return eligibleCreationInvitees(data, viewer).flatMap((id) => {
    const friend = people.get(id);
    return friend && canViewProfile(data, friend, viewer) ? [friend] : [];
  });
}

export function demoPick(
  data: Data,
  viewer: string,
  friend: string,
  idea: Idea,
  want: boolean,
) {
  if (
    !data.is_demo ||
    !trustedFriends(data, viewer).some((f) => f.id === friend) ||
    !Object.hasOwn(ideas, idea)
  )
    throw new Error("Choose a current friend and activity.");
  const picks = (data.demo_picks ?? []).filter(
    (p) => p.friend_id !== friend || p.idea !== idea,
  );
  if (want)
    picks.push({
      friend_id: friend,
      idea,
      matched: friend === "maya" ? idea === "coffee" : idea === "walk",
    });
  return { ...data, demo_picks: picks };
}

export type Window = {
  profile: Profile;
  start: number;
  end: number;
  indefinite: boolean;
};
export const overlapLimit = 5;
export type OverlapFilter = PeopleListSelection | "free";

export function filterOverlapFriends(
  data: Data,
  viewer: string,
  friends: Profile[],
  hours: ReadonlyMap<string, Window>,
  now: number,
  filter: OverlapFilter,
  query: string,
) {
  const members = selectListPeople(
    data,
    viewer,
    filter === "free" ? "friends" : filter,
  );
  const freeNow = (id: string) => {
    const w = hours.get(id);
    return !!w && w.start <= now && w.end > now;
  };
  return friends
    .filter(
      (p) =>
        members.has(p.id) &&
        (filter !== "free" || freeNow(p.id)) &&
        matchesSearch(query, p.name, "@" + p.username),
    )
    .sort(
      (a, b) =>
        Number(freeNow(b.id)) - Number(freeNow(a.id)) ||
        a.name.localeCompare(b.name),
    );
}

const minute = 60_000;

// Only explicit free time. An empty calendar, a location or a busy end time
// says nothing about availability. Indefinite statuses have a two-hour preview.
export function windows(data: Data, viewer: string, now: number) {
  const result = new Map<string, Window>();
  const self = data.profiles.find((f) => f.id === viewer);
  if (!self || viewer !== data.viewer_id) return result;
  const profiles = new Map(
    [self, ...trustedFriends(data, viewer)].map((profile) => [
      profile.id,
      profile,
    ]),
  );
  for (const p of data.presence ?? []) {
    const profile = profiles.get(p.owner_id);
    if (!profile || (p.owner_id !== viewer && !p.sharing)) continue;
    const active = activeAvailability(p, now);
    if (active?.status !== "available") continue;
    const since = Date.parse(p.availability_started_at ?? "");
    const start = Number.isFinite(since) ? Math.max(since, now) : now;
    const end = active.end ?? now + 120 * minute;
    if (end > start)
      result.set(profile.id, {
        profile,
        start,
        end,
        indefinite: active.indefinite,
      });
  }
  return result;
}

export function overlap(rows: Window[], now: number) {
  if (rows.length < 2) return null;
  const step = 5 * minute;
  const start =
    Math.ceil(Math.max(now + minute, ...rows.map((row) => row.start)) / step) *
    step;
  const end = Math.min(...rows.map((row) => row.end));
  const minutes = Math.floor((end - start) / minute);
  return minutes < 5 ? null : { start, end, minutes };
}
