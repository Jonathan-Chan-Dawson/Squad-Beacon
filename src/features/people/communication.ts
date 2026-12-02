import { canReadBeaconActivity } from "@/src/features/beacons/beaconModules";
import { canManageBeacon } from "@/src/features/beacons/permissions";
import type { Data, ID, Profile } from "@/src/shared/types";
import { friendIds } from "@/src/shared/domain";
import { chatTimestamp } from "@/src/features/messages/readMarkers";
import { canViewProfile } from "@/src/features/profile/privacy";
import { matchesSearch } from "@/src/shared/search";
import type { PlanningThread } from "@/src/features/planning/types";
import {
  canReadPlanningThread,
  normalizePlanningData,
  pendingPlanningThreads,
} from "@/src/features/planning/domain";
import {
  selectSquadChatPings,
  visibleSquadPingResponses,
} from "@/src/features/organizations/squadChat";
import { canOpenSquadProfile } from "@/src/features/people/squadProfile";
import { canManageSpace } from "@/src/features/spaces/domain";
import {
  canManageOrganization,
  canReadOrganization,
} from "@/src/features/organizations/domain";
import { SOCIAL_ROLE_RANK } from "@/src/features/social/domain";

/** The same authorized requests drive both the notification count and inbox rows. */
export function pendingCommunityJoinRequests(data: Data, userId: ID | null) {
  if (!userId || data.viewer_id !== userId) return [];
  const blocked = (id: string) =>
    data.blocks.some(
      (row) =>
        (row.blocker_id === userId && row.blocked_id === id) ||
        (row.blocked_id === userId && row.blocker_id === id),
    );
  return [
    ...data.squad_join_requests
      .filter((row) => {
        const role = data.squad_members.find(
          (member) =>
            member.squad_id === row.squad_id && member.user_id === userId,
        )?.role;
        return (
          !!role &&
          SOCIAL_ROLE_RANK[role] >= SOCIAL_ROLE_RANK.admin &&
          canOpenSquadProfile(data, row.squad_id, userId) &&
          !blocked(row.user_id)
        );
      })
      .map((row) => ({
        type: "squad" as const,
        entityId: row.squad_id,
        userId: row.user_id,
      })),
    ...data.space_members
      .filter(
        (row) =>
          row.status === "requested" &&
          canManageSpace(data, row.space_id, userId) &&
          !blocked(row.user_id),
      )
      .map((row) => ({
        type: "space" as const,
        entityId: row.space_id,
        userId: row.user_id,
      })),
    ...data.organization_members
      .filter((row) => {
        const org = data.organizations.find(
          (item) => item.id === row.organization_id,
        );
        return (
          row.status === "requested" &&
          !!org &&
          canReadOrganization(data, org.id, userId) &&
          canManageOrganization(org, data.organization_members, userId) &&
          !blocked(row.user_id)
        );
      })
      .map((row) => ({
        type: "organization" as const,
        entityId: row.organization_id,
        userId: row.user_id,
      })),
  ];
}

export type SquadChatRowSummary = {
  preview: string;
  latest: string;
  pingId?: ID;
  needsResponse: boolean;
};

/** Merge the canonical latest Squad Ping into a row without treating it as a chat message. */
export function squadChatRowSummary(
  data: Data,
  squadId: ID,
  userId: ID | null,
  latestMessage: { body: string; created_at: string } | undefined,
  fallback: string,
  now = Date.now(),
  indexed?: { pings: PlanningThread[]; needsResponse: boolean },
): SquadChatRowSummary {
  if (!userId || !canOpenSquadProfile(data, squadId, userId)) {
    return { preview: fallback, latest: "", needsResponse: false };
  }

  const pings = indexed?.pings ?? selectSquadChatPings(data, squadId, userId);
  const latestPing = pings.at(-1);
  const messageTime = chatTimestamp(latestMessage?.created_at ?? "");
  const pingTime = chatTimestamp(latestPing?.created_at ?? "");
  const pingIsNewer =
    !!latestPing &&
    Number.isFinite(pingTime) &&
    (!Number.isFinite(messageTime) || pingTime > messageTime);
  const needsResponse =
    indexed?.needsResponse ??
    pendingPlanningThreads(data, normalizePlanningData(data), userId, now).some(
      (thread) => thread.audience === "squad" && thread.audience_id === squadId,
    );

  if (pingIsNewer && latestPing) {
    const response = visibleSquadPingResponses(data, latestPing, userId).find(
      (item) => item.user_id === userId,
    );
    const responseLabel = response
      ? {
          interested: "Interested",
          maybe: "Maybe",
          pass: "Pass",
        }[response.response]
      : undefined;
    return {
      preview: `Ping · ${latestPing.title}${responseLabel ? ` · You replied ${responseLabel}` : ""}`,
      latest: latestPing.created_at,
      pingId: latestPing.id,
      needsResponse,
    };
  }

  return {
    preview: latestMessage?.body ?? fallback,
    latest: latestMessage?.created_at ?? "",
    needsResponse,
  };
}

/** Only route to an exact Squad Ping card when the live snapshot still grants access. */
export function canOpenSquadPing(
  data: Data,
  thread: PlanningThread,
  userId: ID | null,
) {
  const squadId = thread.audience_id;
  return !!(
    userId &&
    data.viewer_id === userId &&
    thread.kind === "ping" &&
    thread.audience === "squad" &&
    squadId &&
    canOpenSquadProfile(data, squadId, userId) &&
    canReadPlanningThread(data, thread, userId)
  );
}

/** Search-only People results are limited to current-snapshot readable profiles. */
export function searchablePeople(
  data: Data,
  userId: ID | null,
  query: string,
): Profile[] {
  if (!userId || data.viewer_id !== userId || !query.trim()) return [];
  const friends = new Set(friendIds(data, userId));
  return data.profiles
    .filter(
      (profile) =>
        profile.id !== userId &&
        !friends.has(profile.id) &&
        canViewProfile(data, profile, userId) &&
        matchesSearch(query, profile.name, profile.username),
    )
    .sort((left, right) => left.name.localeCompare(right.name))
    .slice(0, 6);
}

export function pendingInvitationRows(data: Data, viewer: ID | null, now = Date.now()) {
  const current = !!viewer && data.viewer_id === viewer;
  const blocked = new Set(data.blocks.flatMap((row) =>
    row.blocker_id === viewer ? [row.blocked_id] : row.blocked_id === viewer ? [row.blocker_id] : [],
  ));
  const activities = new Map(data.activities.map((activity) => [activity.id, activity]));
  return {
    friends: current ? data.friendships.filter((row) =>
      row.recipient_id === viewer && row.status === "pending" && !blocked.has(row.sender_id),
    ) : [],
    squads: current ? data.squad_invites.filter((row) =>
      row.recipient_id === viewer && !blocked.has(row.sender_id) && data.squads.some((squad) =>
        squad.id === row.squad_id && !squad.archived_at && !blocked.has(squad.owner_id),
      ) && !data.squad_bans.some((ban) => ban.squad_id === row.squad_id && ban.user_id === viewer),
    ) : [],
    organizations: current ? (data.organization_members ?? []).filter((row) =>
      row.user_id === viewer && row.status === "invited" && (!row.invited_by || !blocked.has(row.invited_by)) && data.organizations.some(
        (org) => org.id === row.organization_id && !blocked.has(org.owner_id),
      ),
    ) : [],
    spaces: current ? data.space_members.filter((row) =>
      row.user_id === viewer && row.status === "invited" && (!row.invited_by || !blocked.has(row.invited_by)) && data.spaces.some(
        (space) => space.id === row.space_id && !blocked.has(space.owner_id),
      ),
    ) : [],
    requests: pendingCommunityJoinRequests(data, viewer),
    beacons: current ? data.rsvps.filter((row) => {
      const beacon = activities.get(row.activity_id);
      return beacon?.status === "scheduled" && Date.parse(beacon.ends_at) > now &&
        !blocked.has(beacon.owner_id) && !blocked.has(row.user_id) && !!viewer &&
        canReadBeaconActivity(data, beacon, viewer) &&
        ((row.user_id === viewer && row.status === "invited") ||
          (row.status === "requested" && canManageBeacon(data, beacon, viewer)));
    }) : [],
  };
}

/** Count durable responses independently of delivery and mute preferences. */
export function pendingSocialCount(data: Data, viewer: ID | null, now = Date.now()) {
  if (!viewer || data.viewer_id !== viewer) return 0;
  const invitations = pendingInvitationRows(data, viewer, now);
  return Object.values(invitations).reduce((total, rows) => total + rows.length, 0) +
    new Set(pendingPlanningThreads(data, normalizePlanningData(data), viewer, now).map((row) => row.id)).size;
}
