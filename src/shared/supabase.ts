import "react-native-url-polyfill/auto";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "expo-crypto";
const nativeStorageOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};
const storage = {
  async getItem(key: string) {
    if (Platform.OS === "web")
      return typeof sessionStorage === "undefined"
        ? null
        : sessionStorage.getItem(key);
    const count = Number((await SecureStore.getItemAsync(key + ".count")) ?? 0);
    if (!count) return null;
    const chunks = await Promise.all(
      Array.from({ length: count }, (_, i) =>
        SecureStore.getItemAsync(key + "." + i),
      ),
    );
    return chunks.some((c) => c === null) ? null : chunks.join("");
  },
  async setItem(key: string, value: string) {
    if (Platform.OS === "web") {
      if (typeof sessionStorage !== "undefined")
        sessionStorage.setItem(key, value);
      return;
    }
    const previousCount = Number(
      (await SecureStore.getItemAsync(key + ".count")) ?? 0,
    );
    const count = Math.ceil(value.length / 1800);
    await SecureStore.deleteItemAsync(key + ".count");
    for (let i = 0; i < count; i++)
      await SecureStore.setItemAsync(
        key + "." + i,
        value.slice(i * 1800, (i + 1) * 1800),
        nativeStorageOptions,
      );
    for (let i = count; i < previousCount; i++)
      await SecureStore.deleteItemAsync(key + "." + i);
    await SecureStore.setItemAsync(
      key + ".count",
      String(count),
      nativeStorageOptions,
    );
  },
  async removeItem(key: string) {
    if (Platform.OS === "web") {
      if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(key);
      return;
    }
    const count = Number((await SecureStore.getItemAsync(key + ".count")) ?? 0);
    await SecureStore.deleteItemAsync(key + ".count");
    for (let i = 0; i < count; i++)
      await SecureStore.deleteItemAsync(key + "." + i);
  },
};
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          storage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          flowType: "pkce",
        },
      })
    : null;
const pendingRequests = new Map<string, { fingerprint: string; id: string }>();
export function clearPendingRequests() {
  pendingRequests.clear();
}
export async function rpc(
  action: string,
  payload: Record<string, unknown> = {},
  explicitRequestId?: string,
  expectedViewerId?: string,
  assertCurrent?: () => void,
) {
  if (!supabase) throw new Error("Connect Supabase to use a real account.");
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Sign in to continue.");
  assertCurrent?.();
  if (expectedViewerId && session.user.id !== expectedViewerId) throw new Error(action === "rsvp" ? "Your account changed. Refresh before responding." : "Your account changed before publication. Return to the account that started this Beacon.");
  const key = session.user.id + ":" + action;
  // Keep only the latest operation of each kind in memory. Coordinates are never retried.
  const retryable = ![
    "location_publish",
    "update_location",
    "start_location",
    "stop_location",
  ].includes(action);
  const fingerprint = JSON.stringify(payload);
  const previous = retryable ? pendingRequests.get(key) : undefined;
  const requestId =
    explicitRequestId ?? (previous?.fingerprint === fingerprint ? previous.id : randomUUID());
  if (retryable) pendingRequests.set(key, { fingerprint, id: requestId });
  const discoveryParams =
    action === "set_beacon_guest_visibility"
      ? { p_activity_id: payload.activity_id, p_enabled: payload.enabled }
      : action === "join_public_beacon"
      ? { p_activity_id: payload.activity_id }
      : action === "publish_beacon_discovery" ||
          action === "unpublish_beacon_discovery"
        ? {
            p_activity_id: payload.activity_id,
            p_enabled: action === "publish_beacon_discovery",
            p_area_label: payload.area_label ?? "",
            p_lat: payload.coarse_lat ?? null,
            p_lng: payload.coarse_lng ?? null,
          }
        : null;
  const { data, error, status } = await supabase.rpc(
    discoveryParams
      ? action === "set_beacon_guest_visibility"
        ? "set_beacon_guest_visibility"
        : action === "join_public_beacon"
        ? "join_public_beacon"
        : "set_beacon_discovery"
      : "beacon_action",
    discoveryParams ?? { action, payload: expectedViewerId ? { ...payload, expected_actor_id: expectedViewerId } : payload, request_id: requestId },
  );
  assertCurrent?.();
  if (status !== 0) pendingRequests.delete(key);
  if (error) {
    const failure = new Error(error.message) as Error & { definitive?: boolean };
    failure.definitive = status >= 400 && status < 500 && (error.code === "P0001" || /^22|^23/.test(error.code ?? ""));
    throw failure;
  }
  return data as Record<string, unknown>;
}
