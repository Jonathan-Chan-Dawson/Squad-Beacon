import { prepareDiscoveryFriends } from "@/src/features/maps/discoveryFriends";
import {
  selectedBeaconCategories,
  wantsHappeningNow,
} from "@/src/shared/explorationFilters";
import type { Activity, Data } from "@/src/shared/types";
import { browseBeacons } from "@/src/shared/browsing";
import {
  matchesExplorationArea,
  type ExplorationArea,
  type ExplorationFilters,
} from "@/src/shared/exploration";
import { canReadBeaconActivity } from "./beaconModules";
import { canViewBeaconMeetingDetails } from "@/src/features/people/previews/personPreview";
import { matchesBeaconFilters } from "@/src/features/maps/filtering";
import { matchesSelectedCategories } from "@/src/features/maps/mapUIselectors";
import { isHubActivityStarted } from "./hubSelectors";
import { findSnapshotRow } from "@/src/shared/snapshotRows";

/** Discovery search only receives meeting fields the viewer is allowed to read. */
export function discoveryActivities(
  data: Data,
  userId: string | null,
  now: number,
  period: "Active" | "Upcoming",
  query: string,
  filters: ExplorationFilters,
  area: ExplorationArea | null,
) {
  if (!userId || data.viewer_id !== userId) return [] as Activity[];
  if (
    (wantsHappeningNow(filters) && period === "Upcoming") ||
    (filters.time === "Upcoming" && period === "Active")
  )
    return [];
  const search = query.trim();
  const areaUsesPlaces = !!area && area.kind !== "near-me";
  const safeData = search
    ? { ...data, places: data.places.filter((place) =>
        canViewBeaconMeetingDetails(data, place.activity_id, userId),
      ) }
    : data;
  const categories = selectedBeaconCategories(filters);
  const friends = prepareDiscoveryFriends(data, userId, filters.friendScope);
  return browseBeacons(
    safeData,
    userId,
    {
      period,
      sort: "Soonest",
      query: search,
      category: "All categories",
      audience: filters.audience === "Public" ? "public" : filters.audience,
      joined: filters.join === "I'm In",
    },
    now,
  )
    .filter(
      (activity) =>
        activity.mode !== "solo" &&
        canReadBeaconActivity(data, activity, userId) &&
        isHubActivityStarted(activity),
    )
    .filter((activity) =>
      matchesSelectedCategories(activity.category, categories),
    )
    .filter(
      (activity) => !filters.planId || activity.plan_id === filters.planId,
    )
    .filter((activity) =>
      matchesBeaconFilters(safeData, activity, userId, filters, now, {
        includeBaseFilters: false,
        friends,
        query: search,
      }),
    )
    .filter((activity) => {
      if (!areaUsesPlaces || !canViewBeaconMeetingDetails(data, activity.id, userId)) return true;
      const place = findSnapshotRow(safeData.places, "activity_id", activity.id);
      const coordinate =
        place?.online_url == null &&
        place?.latitude != null &&
        place.longitude != null
          ? { latitude: place.latitude, longitude: place.longitude }
          : null;
      return !!place?.online_url || matchesExplorationArea(area, coordinate);
    });
}
