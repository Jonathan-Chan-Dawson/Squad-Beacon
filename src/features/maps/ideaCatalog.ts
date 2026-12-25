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

export function cityIdeas({ bounds, zoom }: MapViewport, width: number, height: number, day: number) {
  const result: MapContextPoint[] = [];
  const { north, south, east, west } = bounds;
  if (zoom > 12 || width < 180 || height < 200 || north <= south) return result;
  const span = east - west + (east < west ? 360 : 0);
  if (!span) return result;
  const positions: [number, number][] = [];
  const limit = Math.min(14, Math.max(3, Math.floor(width * height / 40000)));
  for (let i = 0; i < areas.length && result.length < limit; i++) {
    const [city, latitude, longitude] = areas[i];
    if (latitude > north || latitude < south) continue;
    const dx = longitude - west + (longitude < west ? 360 : 0);
    if (dx > span) continue;
    const x = dx / span * width;
    const y = (north - latitude) / (north - south) * height;
    if (x < (zoom >= 9 ? 48 : 24) || x > width - 64 || y < 112 || y > height - 120 ||
      positions.some(([a, b]) => Math.hypot(x - a, y - b) < (zoom >= 9 ? 104 : 86))) continue;
    positions.push([x, y]);
    const idea = outdoors[(i * 17 + day) % outdoors.length];
    result.push({ id: "idea:" + i, suggestion: true, ideaCity: city, showIdeaName: zoom >= 9, ideaRecipe: idea.recipe,
      title: idea.title, latitude, longitude, category: idea.category });
  }
  return result;
}
