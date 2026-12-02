import { router } from "expo-router";
import { useBeacon } from "@/src/shared/store";
import { pendingInvitationRows } from "./communication";
import type { ResponseInvitation } from "./components/ResponsesSheet";

export function useResponseInvitations(now: number): ResponseInvitation[] {
  const { data, userId, act } = useBeacon();
  const pendingInvitations = pendingInvitationRows(data, userId, now);
  return [
    ...pendingInvitations.friends
      .map((row) => ({
        id: `friend:${row.id}`,
        title: "Friend request",
        sourceLabel: data.profiles.find((item) => item.id === row.sender_id)
          ?.name,
        actions: [
          {
            id: "accept",
            label: "Accept friend",
            onPress: async () => {
              await act("accept_friend", { id: row.id });
            },
          },
        ],
      })),
    ...pendingInvitations.squads
      .map((row) => ({
        id: `squad:${row.id}`,
        title: "Squad invitation",
        sourceLabel: data.squads.find((item) => item.id === row.squad_id)
          ?.name,
        actions: [
          {
            id: "accept",
            label: "Accept squad invitation",
            onPress: async () => {
              await act("accept_squad", { id: row.id });
            },
          },
        ],
      })),
    ...pendingInvitations.organizations
      .map((row) => ({
        id: `org:${row.organization_id}`,
        title: "Network invitation",
        sourceLabel: data.organizations.find(
          (item) => item.id === row.organization_id,
        )?.name,
        actions: [
          {
            id: "accept",
            label: "Accept organization",
            onPress: async () => {
              await act("respond_organization_invite", {
                organization_id: row.organization_id,
                accept: true,
              });
            },
          },
          {
            id: "decline",
            label: "Decline",
            onPress: async () => {
              await act("respond_organization_invite", {
                organization_id: row.organization_id,
                accept: false,
              });
            },
          },
        ],
      })),
    ...pendingInvitations.spaces
      .map((row) => ({
        id: `space:${row.space_id}`,
        title: "Organization invitation",
        sourceLabel: data.spaces.find((item) => item.id === row.space_id)
          ?.name,
        actions: [
          {
            id: "accept",
            label: "Accept",
            onPress: async () => {
              await act("respond_space_invite", {
                space_id: row.space_id,
                accept: true,
              });
            },
          },
          {
            id: "decline",
            label: "Decline",
            onPress: async () => {
              await act("respond_space_invite", {
                space_id: row.space_id,
                accept: false,
              });
            },
          },
        ],
      })),
    ...pendingInvitations.requests.map((row) => ({
      id: `request:${row.type}:${row.entityId}:${row.userId}`,
      title: "Join request",
      sourceLabel:
        row.type === "squad"
          ? data.squads.find((item) => item.id === row.entityId)?.name
          : row.type === "space"
            ? data.spaces.find((item) => item.id === row.entityId)?.name
            : data.organizations.find((item) => item.id === row.entityId)
                ?.name,
      actions: [
        {
          id: "approve",
          label: "Approve",
          onPress: async () => {
            await act(`approve_${row.type}_join_request`, {
              [`${row.type}_id`]: row.entityId,
              user_id: row.userId,
            });
          },
        },
        {
          id: "decline",
          label: "Decline",
          onPress: async () => {
            await act(`deny_${row.type}_join_request`, {
              [`${row.type}_id`]: row.entityId,
              user_id: row.userId,
            });
          },
        },
      ],
    })),
    ...pendingInvitations.beacons
      .map((row) => ({
        id: `beacon:${row.activity_id}:${row.user_id}`,
        title:
          row.status === "requested"
            ? "Beacon request"
            : "Beacon invitation",
        sourceLabel: data.activities.find(
          (item) => item.id === row.activity_id,
        )?.title,
        actions: [
          {
            id: "open",
            label:
              row.status === "requested"
                ? "Review request"
                : "View invitation",
            onPress: () => {
              router.push({
                pathname: "/activity/[id]",
                params: { id: row.activity_id },
              });
            },
          },
        ],
      })),
  ];
}
