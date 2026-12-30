import { useMemo } from "react";
import type { Activity, Data } from "@/src/shared/types";
import type { MapContextPoint } from "./contextFilters";
import { mapBeaconMarkerStates, type prepareMapIdentity } from "./markerIdentity";

/** Panning changes public pins and suggestions without changing private access. */
export function useMapBeaconMarkerStates(
  data: Data,
  activities: readonly Activity[],
  points: readonly MapContextPoint[] | undefined,
  lookup: ReturnType<typeof prepareMapIdentity>,
  now: number,
) {
  const activityStates = useMemo(
    () => mapBeaconMarkerStates(data, activities, undefined, lookup, now),
    [data, activities, lookup, now],
  );
  return useMemo(() => {
    if (!points?.length) return activityStates;
    // Resolve off-list Plan stops through the same viewer checks. A public
    // summary must never overwrite the state of an already readable Beacon.
    const extra = mapBeaconMarkerStates(data, [], points, lookup, now);
    if (!extra.size) return activityStates;
    const states = new Map(activityStates);
    for (const [id, state] of extra) {
      if (!states.has(id)) states.set(id, state);
    }
    return states;
  }, [activityStates, data, points, lookup, now]);
}
