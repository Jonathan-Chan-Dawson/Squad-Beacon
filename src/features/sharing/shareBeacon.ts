import { Share } from "react-native";
import * as ExpoLinking from "expo-linking";
import { router, type Href } from "expo-router";
import type { Activity, Data } from "@/src/shared/types";
import { canManageBeacon } from "@/src/features/beacons/permissions";
import { guestSharingOrigin } from "./guestTransport";

/** A regular activity link never grants the recipient access. */
export function guestLinkKind(data: Data, viewer: string | null, activity: Activity) {
  if (!viewer || data.viewer_id !== viewer || !guestSharingOrigin()) return null;
  if (activity.mode === "solo") {
    return activity.solo_purpose !== "activity_note" && activity.owner_id === viewer &&
      data.capabilities?.guest_planning ? "status" : null;
  }
  return data.capabilities?.guest_sharing &&
    (activity.owner_id === viewer || canManageBeacon(data, activity, viewer)) ? "beacon" : null;
}

export async function shareBeaconInvitation(data: Data, viewer: string | null, activity: Activity) {
  if (!viewer || data.viewer_id !== viewer) throw new Error("Refresh before sharing this Beacon.");
  const id = encodeURIComponent(activity.id);
  const kind = guestLinkKind(data, viewer, activity);
  if (kind) {
    router.push(`/share?kind=${kind}&id=${id}` as Href);
    return;
  }
  const origin = guestSharingOrigin();
  const url = origin ? `${origin}/activity/${id}` : ExpoLinking.createURL(`/activity/${id}`);
  // A copied message can outlive permissions. Keep private titles, times and places inside the app.
  await Share.share({
    title: "Squad Beacon member link",
    message: "Open in Squad Beacon. Sign in with an account that already has access.\n" + url,
  });
}
