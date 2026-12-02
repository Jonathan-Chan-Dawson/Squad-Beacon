// Client notification handling. Server delivery lives in supabase/functions/push-worker/index.ts.
import { useEffect, useRef } from "react";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
export function useNotificationHandling(
  ready: boolean,
  refresh: () => Promise<void>,
  viewerId: string | null,
) {
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    function open(response: Notifications.NotificationResponse) {
      const request = response.notification.request;
      if (handled.current === request.identifier) return;
      handled.current = request.identifier;
      void Notifications.clearLastNotificationResponseAsync();
      const { activity_id: id, recipient_id: recipient, kind, target_id: target } = request.content.data ?? {};
      if (typeof recipient === "string" && recipient !== viewerId) return;
      void refresh();
      const uuid = (value: unknown): value is string =>
        typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
      if (kind === "dm" && uuid(target)) {
        router.push({ pathname: "/messages/[id]", params: { id: target } });
      } else if (kind === "squad_chat" && uuid(target)) {
        router.push({ pathname: "/squad-chat/[id]", params: { id: target } });
      } else if (kind === "organization_chat" && uuid(target)) {
        router.push({ pathname: "/organization/[id]", params: { id: target, tab: "Chat" } });
      } else if (kind === "planning" || kind === "planning_organizer") {
        router.push({ pathname: "/responses", params: uuid(target) ? { threadId: target } : { scope: "beacons" } });
      } else if (uuid(id)) {
        router.push({ pathname: "/(tabs)", params: { beacon: id } });
      } else {
        router.push("/responses");
      }
    }
    const subscription =
      Notifications.addNotificationResponseReceivedListener(open);
    const incoming = Notifications.addNotificationReceivedListener(() => {
      void refresh();
    });
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    return () => {
      subscription.remove();
      incoming.remove();
    };
  }, [ready, refresh, viewerId]);
}
