import cities from "./ideaCities.json";
import type { MapViewport } from "@/src/shared/exploration";
import { publicRecipes, templates } from "@/src/shared/templates";
import type { MapContextPoint } from "./contextFilters";

// Natural Earth, populated places (1:10m, public domain). Coordinates describe
// cities, never venues. Never send them to an editor as a meeting location.
const areas = cities as [string, number, number][];
export const ideas = publicRecipes.flatMap((recipe, index) =>
  index < templates.length || recipe.groupId === "custom-other" ? [] : [{ ...recipe, recipe: String(index) }]);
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
  return result;
}

// Persist catalog references only. Never turn a map center or a random grid cell
// into a location recommendation, even when there are no results.
export type IdeaRef = { city: number; recipe: string };

export function restoreIdeas(refs: readonly IdeaRef[]): MapContextPoint[] {
  return refs.flatMap(({ city, recipe }) => {
    const area = areas[city];
    const item = ideas.find(idea => idea.recipe === recipe);
    if (!area || !item) return [];
    const [ideaCity, latitude, longitude] = area;
    return [{ id: "idea:" + city, ideaCity, latitude, longitude, suggestion: true,
      title: item.title, category: item.category, ideaRecipe: recipe }];
  });
}

export function generateIdeas(viewport: MapViewport, width: number, height: number,
  seed: number, occupied: readonly Point[]) {
  const pins = cityIdeas(viewport, width, height, seed, occupied);
  if (pins.length || viewport.zoom < 10) {
    return { refs: pins.map(p => ({ city: Number(p.id.slice(5)), recipe: p.ideaRecipe! })) };
  }
  // A street-level view can be smaller than the distance to a city label.
  // Only offer a nearby city on explicit request, never during pan or zoom.
  const { latitude, longitude } = viewport.center;
  let nearest = -1;
  let distance = 25;
  const longitudeScale = Math.cos(latitude * Math.PI / 180);
  areas.forEach(([, lat, lng], index) => {
    const delta = ((lng - longitude + 540) % 360) - 180;
    const km = 111.2 * Math.hypot(lat - latitude, delta * longitudeScale);
    if (km < distance && !occupied.some(p => Math.abs(p.latitude - lat) < 0.01 &&
        Math.abs(p.longitude - lng) * longitudeScale < 0.01)) {
      nearest = index;
      distance = km;
    }
  });
  if (nearest < 0) return { refs: [] };
  const [, lat, lng] = areas[nearest];
  return {
    refs: [{ city: nearest, recipe: outdoors[(nearest * 17 + seed) % outdoors.length].recipe }],
    focus: { latitude: lat, longitude: lng },
  };
}
