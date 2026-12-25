import cities from "./ideaCities.json";
import type { MapViewport } from "@/src/shared/exploration";
import { beaconTemplateCatalog, templates } from "@/src/shared/templates";
import type { MapContextPoint } from "./contextFilters";

// Natural Earth, populated places (1:10m, public domain). Coordinates describe
// cities, never venues. Never send them to an editor as a meeting location.
const areas = cities as [string, number, number][];
export const ideas = beaconTemplateCatalog.flatMap((recipe, index) =>
  recipe.groupId === "custom-other" ? [] : [{ ...recipe, recipe: String(templates.length + index) }]);
const outdoors = ideas.filter((item) => ["food-dining", "nature-outdoors", "sports-fitness",
  "hangout-social", "creative", "entertainment"].includes(item.groupId ?? ""));

type Point = Pick<MapContextPoint, "latitude" | "longitude">;

export function ideaFocusZoom(zoom: number) {
  return Math.max(zoom, Math.min(17, Math.max(11, Math.ceil(zoom) + 2)));
}

export function nextIdea(point: MapContextPoint): MapContextPoint {
  const index = ideas.findIndex(item => item.recipe === point.ideaRecipe);
  const item = ideas[(index + 47) % ideas.length];
  return { ...point, title: item.title, category: item.category, ideaRecipe: item.recipe };
}

// An area prompt is an invitation to pick a place. Never prefill its coordinates.
export function areaIdea(center: Point, day: number): MapContextPoint {
  const index = Math.abs(Math.round(center.latitude * 100) * 31 + Math.round(center.longitude * 100) + day);
  const item = outdoors[index % outdoors.length];
  return { id: "idea:area", latitude: center.latitude, longitude: center.longitude,
    title: item.title, category: item.category, suggestion: true, ideaRecipe: item.recipe, showIdeaName: true };
}

export function cityIdeas({ bounds, zoom }: MapViewport, width: number, height: number, day: number, occupied: readonly Point[] = []) {
  const result: MapContextPoint[] = [];
  const { north, south, east, west } = bounds;
  if (zoom > 16 || width < 180 || height < 200 || north <= south) return result;
  const span = east - west + (east < west ? 360 : 0);
  if (!span) return result;
  const project = ({ latitude, longitude }: Point): [number, number] => [
    ((longitude - west + 360) % 360) / span * width,
    (north - latitude) / (north - south) * height,
  ];
  const reserved = occupied.map(project);
  const clear = (x: number, y: number) => !reserved.some(([a,b]) => Math.abs(a-x) < 96 && Math.abs(b-y) < 88);
  const positions: [number, number][] = [];
  const limit = zoom >= 11 ? 1 : Math.min(occupied.length ? 5 : 14, Math.max(3, Math.floor(width * height / 40000)));
  for (let i = 0; i < areas.length && result.length < limit; i++) {
    const [city, latitude, longitude] = areas[i];
    if (latitude > north || latitude < south) continue;
    const dx = longitude - west + (longitude < west ? 360 : 0);
    if (dx > span) continue;
    const x = dx / span * width;
    const y = (north - latitude) / (north - south) * height;
    if (x < (zoom >= 9 ? 48 : 24) || x > width - 80 || y < 150 || y > height - 132 || !clear(x, y) ||
      positions.some(([a, b]) => Math.hypot(x - a, y - b) < (zoom >= 9 ? 104 : 86))) continue;
    positions.push([x, y]);
    const idea = outdoors[(i * 17 + day) % outdoors.length];
    result.push({ id: "idea:" + i, suggestion: true, ideaCity: city, showIdeaName: zoom >= 9, ideaRecipe: idea.recipe,
      title: idea.title, latitude, longitude, category: idea.category });
  }
  // At neighborhood scale a city center often falls outside the screen.
  // Use one stable area prompt, away from people, plans and the control rail.
  if (!result.length && zoom >= 10 && width >= 280 && height >= 420) {
    const step = 360 / (2 ** Math.floor(zoom) * 2);
    const mid = west + span / 2;
    const radians = Math.PI / 180;
    const middleY = Math.asinh(Math.tan((north + south) * radians / 2)) / radians;
    const row = Math.round(middleY / step);
    const lng = Math.round(mid / step) * step;
    for (const [dx, dy] of [[0,0],[-1,0],[0,1],[0,-1],[1,0],[-1,1],[-1,-1]]) {
      const point = { latitude: Math.atan(Math.sinh((row + dy) * step * radians)) / radians, longitude: ((lng + dx * step + 540) % 360) - 180 };
      const [x,y] = project(point);
      if (x >= 52 && x <= width - 80 && y >= 150 && y <= height - 132 && clear(x,y)) {
        result.push(areaIdea(point, day));
        break;
      }
    }
  }
  return result;
}
