import { useCallback } from "react";
import { AppState, Platform } from "react-native";
import { useFocusEffect } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useBeacon } from "@/src/shared/store";
import { supabase } from "@/src/shared/supabase";
import type { NotificationScope } from "./notificationPreferences";

export function useChatNotificationFocus(scope: NotificationScope, target: string | undefined, enabled: boolean) {
  const { data, userId, demo, getViewerEpoch } = useBeacon();
  const available = enabled && !demo && !!data.capabilities?.smart_notifications && data.viewer_id === userId;
  useFocusEffect(useCallback(() => {
    const client = supabase;
    if (!available || !userId || !target || !client) return;
    const epoch = getViewerEpoch();
    const session = randomUUID();
    let focused = true;
    let sentActive = false;
    const web = Platform.OS === "web" && typeof document !== "undefined";
    let pending = Promise.resolve();
    function publish(force = false) {
      const active = focused && (web ? document.visibilityState === "visible" : AppState.currentState === "active");
      if (!active && !sentActive) return;
      if (active && sentActive && !force) return;
      sentActive = active;
      pending = pending.then(async () => {
        if (getViewerEpoch() !== epoch || (active && !focused)) return;
        await client!.rpc("beacon_chat_presence", {
          expected_viewer: userId, scope_key: scope, target_id: target, focus_id: session, active,
        });
      }).catch(() => {
        // Presence is best effort. An unrenewed lease expires on the server.
      });
    }
    const update = () => publish();
    publish();
    const subscription = AppState.addEventListener("change", update);
    if (web) document.addEventListener("visibilitychange", update);
    const renewal = setInterval(() => publish(true), 45_000);
    return () => {
      focused = false;
      clearInterval(renewal);
      subscription.remove();
      if (web) document.removeEventListener("visibilitychange", update);
      publish();
    };
  }, [available, getViewerEpoch, scope, target, userId]));
}
