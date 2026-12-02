import type { Data, ID } from "@/src/shared/types";
import type { PlanningThread } from "@/src/features/planning/types";

export type NotificationScope = "dm" | "squad_chat" | "organization_chat" | "squad_planning" | "planning";
export type ChatNotificationMode = "all" | "mentions";
export const muteHours = [1, 8, 24] as const;
export interface NotificationPreference {
  scope: NotificationScope;
  target_id: ID;
  mode: ChatNotificationMode;
  mute_until: string | null;
  muted_indefinitely: boolean;
}

export function notificationPreference(data: Data, viewer: ID | null, scope: NotificationScope, target: ID) {
  if (!viewer || data.viewer_id !== viewer) return undefined;
  return data.notification_preferences?.find((row) => row.scope === scope && row.target_id === target);
}

export function isMuted(preference: NotificationPreference | undefined, now: number) {
  return !!preference && (preference.muted_indefinitely || (!!preference.mute_until && Date.parse(preference.mute_until) > now));
}

export function planningIsMuted(data: Data, viewer: ID | null, thread: PlanningThread, now: number) {
  return isMuted(notificationPreference(data, viewer, "planning", thread.id), now) ||
    (thread.audience === "squad" && !!thread.audience_id &&
      isMuted(notificationPreference(data, viewer, "squad_planning", thread.audience_id), now));
}
