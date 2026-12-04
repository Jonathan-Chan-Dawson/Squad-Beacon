import { currentActivity, upNext } from "./livingActivity";
import type { Activity, Category, Data, PlanningThread, PlanningThreadKind } from "@/src/shared/types";
import { friendIds } from "@/src/shared/domain";
import { selectPersonPreview } from "@/src/features/people/previews/personPreview";
import { visibleSoloActivity } from "@/src/features/maps/soloActivity";
import { canReadPlanningThread } from "@/src/features/planning/domain";
import { canReadActivityPreview, canReadBeaconActivity } from "./beaconModules";
import { beaconRoleFor, beaconSeatCount, isApprovedGoing } from "./permissions";
import type { SafeFriendNowRow } from "./components/feed/FriendsNow";
import { matchesSearch } from "@/src/shared/search";
import { statusNoteText, visibleStatusAttachment } from "./statusAttachments";
import { visibleCurrentBeacon } from "./currentStatusBeacon";
import {
  selectListPeople,
  type PeopleListSelection,
} from "@/src/features/people/privateLists";

export type SocialFriend = SafeFriendNowRow & {
  activityPreview?: PeopleActivityPreview;
  availabilityDetail?: ReturnType<typeof selectPersonPreview>["availabilityDetail"];
  currentActivityTitle?: string;
  attachment?: ReturnType<typeof visibleStatusAttachment>;
  currentBeacon?: ReturnType<typeof visibleCurrentBeacon>;
  note?: ReturnType<typeof visibleSoloActivity>;
  beacon?: {
    id: string;
    title: string;
    label: string;
    category: Category;
    emoji?: string | null;
    goingCount: number;
  };
  ping?: { id: string; title: string };
};

type PeopleBeaconRole = "hosting" | "cohosting" | "going";
export type PeopleActivityPreview =
  | { kind: "beacon"; id: string; title: string; beacon: Activity; role?: PeopleBeaconRole }
  | { kind: PlanningThreadKind; id: string; title: string; awaitingDraw: boolean }
  | { kind: "personal"; id: string; title: string; category: Category };

function peopleBeacon(beacon: Activity, role?: PeopleBeaconRole): PeopleActivityPreview {
  return { kind: "beacon", id: beacon.id, title: beacon.title, beacon, role };
}

function peoplePlanning(thread: PlanningThread, now: number): PeopleActivityPreview {
  return {
    kind: thread.kind, id: thread.id, title: thread.title,
    awaitingDraw: thread.kind === "draw" && Date.parse(thread.deadline_at) <= now,
  };
}

function peoplePersonal(activity: Activity): PeopleActivityPreview {
  return { kind: "personal", id: activity.id, title: activity.title, category: activity.category };
}

export function ownPeopleActivity(data: Data, viewer: string, now: number, status?: Activity): PeopleActivityPreview | undefined {
  if (data.viewer_id !== viewer) return;
  const current = currentActivity(data, viewer, viewer, now);
  if (current?.type === "beacon") return peopleBeacon(current.activity, current.role);
  const attachment = visibleStatusAttachment(data, status, viewer, now);
  if (attachment?.type === "beacon") {
    const beacon = data.activities.find((item) => item.id === attachment.id);
    if (beacon) return peopleBeacon(beacon);
  } else if (attachment) {
    const thread = data.planning_threads.find((item) => item.id === attachment.id);
    if (thread) return peoplePlanning(thread, now);
  }
  if (current?.type === "activity_note" && current.activity.title.trim().toLowerCase() !== statusNoteText(status).trim().toLowerCase()) {
    return peoplePersonal(current.activity);
  }
  const upcoming = upNext(data, viewer, now);
  if (!upcoming) return;
  const role = beaconRoleFor(data, upcoming, viewer);
  return peopleBeacon(upcoming, role === "owner" ? "hosting" : role === "coowner" ? "cohosting" : "going");
}

function upcomingPeopleBeacons(data: Data, viewer: string, people: Set<string>, now: number) {
  const upcoming = new Map<string, PeopleActivityPreview>();
  const candidates = new Map<string, Activity>();
  const keep = (person: string, beacon: Activity, role: PeopleBeaconRole) => {
    if (!people.has(person)) return;
    const previous = upcoming.get(person);
    if (previous?.kind === "beacon" &&
      (Date.parse(previous.beacon.starts_at) < Date.parse(beacon.starts_at) ||
        (previous.beacon.starts_at === beacon.starts_at && previous.id <= beacon.id))) return;
    upcoming.set(person, peopleBeacon(beacon, role));
  };
  for (const beacon of data.activities) {
    const starts = Date.parse(beacon.starts_at);
    if (beacon.mode === "solo" || beacon.status !== "scheduled" || !(starts > now) ||
      !(Date.parse(beacon.ends_at) > starts) ||
      (beacon.plan_id && beacon.plan_step && !beacon.plan_started_at)) continue;
    candidates.set(beacon.id, beacon);
  }
  const readable = new Map<string, boolean>();
  const blocked = new Set(data.blocks.flatMap((row) =>
    row.blocker_id === viewer ? [row.blocked_id] : row.blocked_id === viewer ? [row.blocker_id] : [],
  ));
  const excluded = new Set(data.activity_exclusions.filter((row) => row.user_id === viewer).map((row) => row.activity_id));
  const canShow = (beacon: Activity) => {
    const cached = readable.get(beacon.id);
    if (cached !== undefined) return cached;
    const allowed = !blocked.has(beacon.owner_id) && !excluded.has(beacon.id) &&
      canReadActivityPreview(data, beacon, viewer);
    readable.set(beacon.id, allowed);
    return allowed;
  };
  for (const beacon of candidates.values()) {
    if (people.has(beacon.owner_id) && canShow(beacon)) keep(beacon.owner_id, beacon, "hosting");
  }
  const cohosts = new Set(data.beacon_roles.filter((row) => row.role === "coowner")
    .map((row) => row.activity_id + ":" + row.user_id));
  for (const rsvp of data.rsvps) {
    if (!people.has(rsvp.user_id)) continue;
    const beacon = candidates.get(rsvp.activity_id);
    if (!beacon || beacon.owner_id === rsvp.user_id || !isApprovedGoing(beacon, rsvp) || !canShow(beacon)) continue;
    keep(rsvp.user_id, beacon, cohosts.has(beacon.id + ":" + rsvp.user_id) ? "cohosting" : "going");
  }
  return upcoming;
}

export function peopleActivityLabel(preview: PeopleActivityPreview, now: number) {
  if (preview.kind === "personal") return "Now";
  if (preview.kind !== "beacon") return preview.awaitingDraw ? "Awaiting draw" : undefined;
  const start = new Date(preview.beacon.starts_at);
  if (start.valueOf() <= now)
    return preview.role === "hosting" ? "Hosting now" : preview.role === "cohosting" ? "Co-hosting now" : "Now";
  const day = start.toDateString() === new Date(now).toDateString() ? "" : start.toLocaleDateString([], { weekday: "short" }) + " ";
  const time = day + start.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (preview.role === "hosting") return "Hosting at " + time;
  if (preview.role === "cohosting") return "Co-hosting at " + time;
  if (preview.role === "going") return "Going at " + time;
  return start.valueOf() - now <= 3600000 ? "Starting soon" : time;
}

/** Every preview is rebuilt from the current authorized snapshot, including open details. */
export function socialFriends(
  data: Data,
  viewer: string | null,
  now: number,
  includeActivityPreview = false,
  onlyFriendId?: string,
): SocialFriend[] {
  if (!viewer || data.viewer_id !== viewer) return [];
  const ids = new Set(friendIds(data, viewer).filter((id) => !onlyFriendId || id === onlyFriendId));
  const upcoming = includeActivityPreview ? upcomingPeopleBeacons(data, viewer, ids, now) : undefined;
  const planning = new Map<string, PlanningThread>();
  if (includeActivityPreview) {
    for (const thread of data.planning_threads) {
      if (!ids.has(thread.owner_id) || thread.status !== "open" ||
        (thread.kind !== "draw" && !(Date.parse(thread.deadline_at) > now)) ||
        !canReadPlanningThread(data, thread, viewer)) continue;
      const previous = planning.get(thread.owner_id);
      if (!previous || thread.deadline_at < previous.deadline_at ||
        (thread.deadline_at === previous.deadline_at && thread.id < previous.id)) planning.set(thread.owner_id, thread);
    }
  }
  return [...ids]
    .flatMap((id): SocialFriend[] => {
      const preview = selectPersonPreview(data, id, viewer, now);
      if (!preview.canMessage) return [];
      const note = preview.canViewFullProfile
        ? (visibleSoloActivity(data, id, viewer, now) ??
          data.activities
            .filter(
              (item) =>
                item.owner_id === id &&
                item.mode === "solo" &&
                item.solo_purpose !== "activity_note" &&
                item.status === "scheduled" &&
                Date.parse(item.starts_at) > now &&
                Date.parse(item.ends_at) > Date.parse(item.starts_at) &&
                canReadBeaconActivity(data, item, viewer),
            )
            .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0])
        : undefined;
      const legacyActivity = preview.canViewFullProfile
        ? data.activities.find(
            (item) =>
              item.mode !== "solo" &&
              item.status === "scheduled" &&
              Date.parse(item.starts_at) <= now &&
              Date.parse(item.ends_at) > now &&
              (item.owner_id === id ||
                isApprovedGoing(
                  item,
                  data.rsvps.find(
                    (rsvp) =>
                      rsvp.activity_id === item.id && rsvp.user_id === id,
                  ),
                )) &&
              canReadBeaconActivity(data, item, viewer),
          )
        : undefined;
      const sharedCurrent = currentActivity(data, id, viewer, now);
      const presence = data.presence?.find((row) => row.owner_id === id);
      const activity =
        data.is_demo || data.capabilities?.living_activity
          ? sharedCurrent?.type === "beacon"
            ? sharedCurrent.activity
            : undefined
          : legacyActivity;
      const attendance =
        activity &&
        data.beacon_attendance.find(
          (item) => item.activity_id === activity.id && item.user_id === id,
        );
      const ping = preview.canViewFullProfile
        ? data.planning_threads.find(
            (thread) =>
              thread.owner_id === id &&
              thread.kind === "ping" &&
              thread.status === "open" &&
              Date.parse(thread.deadline_at) > now &&
              canReadPlanningThread(data, thread, viewer),
          )
        : undefined;
      const attachment = visibleStatusAttachment(data, note, viewer, now);
      const attachedBeacon = includeActivityPreview && attachment?.type === "beacon"
        ? data.activities.find((item) => item.id === attachment.id) : undefined;
      const attachedThread = includeActivityPreview && attachment && attachment.type !== "beacon"
        ? data.planning_threads.find((item) => item.id === attachment.id) : undefined;
      const unresolved = planning.get(id);
      const live = sharedCurrent?.type === "beacon" ? sharedCurrent.activity : activity;
      const activityPreview = includeActivityPreview && preview.canViewFullProfile && presence?.sharing !== false
        ? live ? peopleBeacon(live, sharedCurrent?.role ?? (live.owner_id === id ? "hosting" : "going"))
          : attachedBeacon ? peopleBeacon(attachedBeacon)
          : attachedThread ? peoplePlanning(attachedThread, now)
          : sharedCurrent?.type === "activity_note" && sharedCurrent.activity.title.trim().toLowerCase() !== statusNoteText(note).trim().toLowerCase()
            ? peoplePersonal(sharedCurrent.activity)
            : upcoming?.get(id) ?? (unresolved ? peoplePlanning(unresolved, now) : undefined)
        : undefined;
      return [
        {
          id,
          name: preview.profile?.name ?? "Friend",
          profile: preview.profile,
          availability: preview.availability,
          availabilityDetail: preview.availabilityDetail,
          statusText: statusNoteText(note),
          currentActivityTitle:
            sharedCurrent?.type === "activity_note"
              ? sharedCurrent.activity.title
              : undefined,
          attachment,
          activityPreview,
          currentBeacon:
            sharedCurrent?.type === "beacon"
              ? {
                  activity: sharedCurrent.activity,
                  role: sharedCurrent.role ?? "going",
                }
              : data.is_demo || data.capabilities?.living_activity
                ? null
                : visibleCurrentBeacon(data, note, viewer, now),
          until: presence
            ? (presence.availability_until ?? undefined)
            : note?.ends_at,
          starred: preview.starred,
          hasFreshSharedLocation: false,
          note,
          ...(activity
            ? {
                activeBeaconId: activity.id,
                beacon: {
                  id: activity.id,
                  title: activity.title,
                  category: activity.category,
                  emoji: activity.decoration_emoji,
                  goingCount: beaconSeatCount(data, activity),
                  label:
                    attendance?.state === "present"
                      ? "Present"
                      : attendance?.state === "arriving"
                        ? "Arriving"
                        : activity.owner_id === id
                          ? "Hosting"
                          : "Going",
                },
              }
            : {}),
          ...(ping ? { ping: { id: ping.id, title: ping.title } } : {}),
        },
      ];
    })
    .sort((a, b) => {
      const rank = (friend: SocialFriend) =>
        friend.availability === "available" ||
        friend.availability === "ending-soon"
          ? 4
          : friend.currentBeacon || friend.beacon || friend.ping
            ? 3
            : friend.note
              ? 2
              : 0;
      return (
        rank(b) - rank(a) ||
        Number(b.starred) - Number(a.starred) ||
        a.name.localeCompare(b.name)
      );
    });
}

export function availabilityLabel(friend: SocialFriend, now = Date.now()) {
  if (friend.availabilityDetail) return friend.availabilityDetail.label;
  const time = friend.until
    ? new Date(friend.until).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
  if (
    friend.availability === "available" ||
    friend.availability === "ending-soon"
  )
    return time ? `Available until ${time}` : "Available now";
  if (friend.availability === "unavailable")
    return time ? `Busy until ${time}` : "Busy";
  if (
    friend.note?.available === true &&
    Date.parse(friend.note.starts_at) > now
  )
    return `Available from ${new Date(friend.note.starts_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
  return "No availability shared";
}

export function homeFriendAvailability(friend: SocialFriend, now: number) {
  if (friend.availabilityDetail) return friend.availabilityDetail.label;
  const time = (date: Date) =>
    date.toLocaleTimeString([], {
      hour: "numeric",
      ...(date.getMinutes() ? { minute: "2-digit" } : {}),
    });
  const until = friend.until ? new Date(friend.until) : null;
  const end = until && until.getTime() > now ? time(until) : "";
  if (friend.availability === "available" || friend.availability === "ending-soon")
    return end ? `Free until ${end}` : "Free to hang";
  if (friend.availability === "unavailable")
    return end ? `Busy until ${end}` : "Busy right now";
  if (friend.note?.available === true && Date.parse(friend.note.starts_at) > now) {
    const start = new Date(friend.note.starts_at);
    const day = start.toDateString() === new Date(now).toDateString()
      ? ""
      : `${start.toLocaleDateString([], { month: "short", day: "numeric" })}, `;
    return `Free from ${day}${time(start)}`;
  }
  return null;
}

export function isFreeWithoutEnd(friend: SocialFriend) {
  return friend.availability === "available" && !friend.until;
}

export function prioritizeFreeFriends(friends: readonly SocialFriend[]) {
  const priority = (friend: SocialFriend) => {
    if (isFreeWithoutEnd(friend)) return 0;
    if (friend.availability === "available" || friend.availability === "ending-soon") return 1;
    return 2;
  };
  return [...friends].sort((a, b) => priority(a) - priority(b));
}

export function filterSocialFriends(
  friends: SocialFriend[],
  data: Data,
  viewer: string | null,
  options: {
    query: string;
    filter: string;
    listId?: string | null;
    scope?: PeopleListSelection;
  },
) {
  if (!viewer || data.viewer_id !== viewer) return [];
  const { query, filter, listId } = options;
  const scopedIds = selectListPeople(
    data,
    viewer,
    options.scope ?? (listId ? `custom:${listId}` : "friends"),
  );
  return friends.filter(
    (friend) =>
      scopedIds.has(friend.id) &&
      matchesSearch(
        query,
        friend.name,
        friend.statusText,
        friend.currentActivityTitle ?? "",
        friend.currentBeacon?.activity.title ?? friend.beacon?.title ?? "",
        friend.ping?.title ?? "",
      ) &&
      (filter === "All" ||
        (filter === "Available" &&
          ["available", "ending-soon"].includes(friend.availability)) ||
        (filter === "In a Beacon" &&
          !!(friend.currentBeacon || friend.beacon)) ||
        (filter === "Favorites" && friend.starred)),
  );
}
