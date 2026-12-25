import { isValidCoordinate, type MapViewport } from "@/src/shared/exploration";
import type { MapStyle } from "./components/BeaconMap";
export type MapDevicePreferences = {
  ideaPins: import("./ideaCatalog").IdeaRef[];
  liveUpdates: boolean;
  showFriends: boolean;
  showWeather: boolean;
  style: MapStyle;
  camera?: MapViewport;
  hintsSeen: number;
};
export const defaultMapDevicePreferences: MapDevicePreferences = {
  ideaPins: [],
  liveUpdates: true,
  showFriends: true,
  showWeather: true,
  style: "standard",
  hintsSeen: 0,
};
export function parseMapDevicePreferences(
  value: unknown,
): MapDevicePreferences {
  const row =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const camera = row.camera as MapViewport | undefined;
  const validCamera =
    camera &&
    camera.center &&
    isValidCoordinate(camera.center) &&
    Number.isFinite(camera.zoom) &&
    camera.zoom >= 0 &&
    camera.zoom <= 20 &&
    camera.bounds &&
    Object.values(camera.bounds).every(Number.isFinite) &&
    camera.bounds.north <= 90 &&
    camera.bounds.south >= -90 &&
    camera.bounds.north >= camera.bounds.south &&
    Math.abs(camera.bounds.east) <= 180 &&
    Math.abs(camera.bounds.west) <= 180;
  return {
    ideaPins: Array.isArray(row.ideaPins) ? row.ideaPins.slice(0, 14).flatMap(pin =>
      Number.isInteger(pin?.city) && pin.city >= 0 && typeof pin.recipe === "string" && /^\d{1,6}$/.test(pin.recipe)
        ? [{ city: pin.city, recipe: pin.recipe }] : []) : [],
    liveUpdates: row.liveUpdates !== false,
    showFriends: row.showFriends !== false,
    showWeather: row.showWeather !== false,
    style: row.style === "satellite" ? "satellite" : "standard",
    hintsSeen:
      typeof row.hintsSeen === "number" && Number.isFinite(row.hintsSeen)
        ? Math.max(0, Math.min(3, Math.floor(row.hintsSeen)))
        : 0,
    ...(validCamera ? { camera } : {}),
  };
}
