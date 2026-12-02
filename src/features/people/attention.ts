import { planningIsMuted } from "@/src/features/messages/notificationPreferences";
import type { Data, ID } from "@/src/shared/types";
import { normalizePlanningData, pendingPlanningThreads } from "@/src/features/planning/domain";
import { pendingInvitationRows } from "./communication";
import { selectHubConversations } from "./hubState";

export type ResponseScope = "beacons" | "communities" | "profile";

export function responseScope(id: string): ResponseScope {
  if (id.startsWith("beacon:")) return "beacons";
  if (id.startsWith("friend:")) return "profile";
  return "communities";
}

export function selectBeaconAttention(data: Data, viewer: ID | null, now: number, invitations = pendingInvitationRows(data, viewer, now)) {
  if (!viewer || viewer !== data.viewer_id) return 0;
  const threads = pendingPlanningThreads(data, normalizePlanningData(data), viewer, now);
  return new Set(threads.filter((row) => !planningIsMuted(data, viewer, row, now)).map((row) => row.id)).size + invitations.beacons.length;
}

export function selectAttention(data: Data, viewer: ID | null, now: number) {
  const none = { beacons: 0, chats: 0, communities: 0, profile: 0 };
  if (!viewer || viewer !== data.viewer_id) return none;
  const invites = pendingInvitationRows(data, viewer, now);
  return {
    beacons: selectBeaconAttention(data, viewer, now, invites),
    chats: selectHubConversations(data, viewer, now).filter((row) => row.unread > 0 && !row.muted).length,
    communities: invites.squads.length + invites.spaces.length + invites.organizations.length + invites.requests.length,
    profile: invites.friends.length,
  };
}

const legacyActionNotices = new Set([
  "You have a new message.",
  "You have a friend request.",
  "You have a squad invitation.",
  "You have an activity invitation.",
  "You have a beacon invitation.",
  "An activity has a new RSVP.",
  "Your planning decision needs your action. Open Responses & Invitations.",
]);

export function informationalNotices(data: Data, viewer: ID | null) {
  if (!viewer || data.viewer_id !== viewer) return [];
  const blocked = new Set(data.blocks.flatMap((row) =>
    row.blocker_id === viewer ? [row.blocked_id] : row.blocked_id === viewer ? [row.blocker_id] : [],
  ));
  return data.notices.filter((row) =>
    row.recipient_id === viewer &&
    (!row.delivery_kind || row.delivery_kind === "beacon_change") &&
    !legacyActionNotices.has(row.body) &&
    !row.body.startsWith("Invited you to ") &&
    (!row.actor_id || !blocked.has(row.actor_id)),
  );
}
