import Supercluster from "supercluster";
import type { Category } from "@/src/shared/types";

export type MapPointKind = "beacon" | "person" | "planning";

export interface ClusterPoint {
  id: string;
  kind: MapPointKind;
  latitude: number;
  longitude: number;
  category?: Category;
  mapIcon?: string | null;
  planningKind?: import("@/src/features/planning/types").PlanningThreadKind;
  title?: string;
}

export interface ClusterViewport {
  centerLatitude: number;
  centerLongitude: number;
  zoom: number;
  width: number;
  height: number;
}

export interface MapPointGroup {
  id: string;
  latitude: number;
  longitude: number;
  members: ClusterPoint[];
  clusterId?: number;
  expansionZoom?: number;
}

export interface ClusterCategoryCount {
  category: Category | "People";
  count: number;
}

export interface MapClusterBounds {
  north: number;
  south: number;
  east: number;
  west: number;
  longitudeSpan: number;
  centerLongitude: number;
}

export interface MapPointPriority {
  /** Lower values are more relevant. Tiers follow the map discovery policy. */
  tier: number;
  affinity?: number;
  attendance?: number;
}

export const MAX_RENDERED_MAP_FEATURES = 150;
export const CLUSTER_PREVIEW_ICON_SIZE = 28;
export const CLUSTER_PREVIEW_GAP = 2;
const CLUSTER_MIN_ZOOM = 0;
export const MAP_MAX_ZOOM = 22;
// An isolated distant result shouldn't turn a neighborhood into a world map.
// This only frames the first visit. Explicit fits still include every point.
export function initialMapPoints<T extends { latitude: number; longitude: number }>(points: readonly T[]) {
  if (points.length < 3) return points;
  const middle = Math.floor(points.length / 2);
  const median = (key: "latitude" | "longitude") =>
    points.map((point) => point[key]).sort((a, b) => a - b)[middle];
  const lat = median("latitude");
  const lng = median("longitude");
  const scale = Math.cos(lat * Math.PI / 180);
  const local = points.filter((p) =>
    Math.hypot(p.latitude - lat, (p.longitude - lng) * scale) * 111 <= 12
  );
  return local.length > points.length / 2 ? local : points;
}

// Map SDK regions use degrees. Clustering and Leaflet use a 256px Mercator world.
export function nativeMapZoom(longitudeDelta: number, width: number) {
  if (![longitudeDelta, width].every((v) => Number.isFinite(v) && v > 0)) return 0;
  return Math.max(0, Math.min(MAP_MAX_ZOOM, Math.log2((width * 360) / (256 * longitudeDelta))));
}

export function mapRegionSpan(latitude: number, zoom: number, viewport: { width: number; height: number }) {
  const world = 256 * 2 ** Math.min(MAP_MAX_ZOOM, Math.max(0, zoom));
  const radians = Math.min(85.051129, Math.abs(latitude)) * Math.PI / 180;
  const center = Math.asinh(Math.tan(radians));
  const half = Math.PI * viewport.height / world;
  const toLatitude = (y: number) => Math.atan(Math.sinh(y)) * 180 / Math.PI;
  return {
    longitudeDelta: Math.min(360, viewport.width * 360 / world),
    latitudeDelta: toLatitude(center + half) - toLatitude(center - half),
  };
}

const CLUSTER_MAX_ZOOM = MAP_MAX_ZOOM;
const VIEWPORT_MARKER_BUFFER = 44;
const MAX_MERCATOR_LATITUDE = 85.05112878;
const CATEGORIES: Category[] = [
  "Fitness",
  "Study",
  "Gaming",
  "Creative",
  "Social",
  "Other",
];

/**
 * Orders cluster previews consistently without coupling marker UI to app data.
 * Tiers: joined Beacon, Starred Friend, live Beacon, soon Beacon, busy Beacon,
 * available Friend, Close Friend, then other nearby entities.
 */
export function rankClusterMembers(
  members: ClusterPoint[],
  priorities: Record<string, MapPointPriority> = {},
) {
  return [...members].sort((left, right) => {
    const leftPriority = priorities[left.id] ?? { tier: 7, attendance: 0 };
    const rightPriority = priorities[right.id] ?? { tier: 7, attendance: 0 };
    return (
      leftPriority.tier - rightPriority.tier ||
      (rightPriority.affinity ?? 0) - (leftPriority.affinity ?? 0) ||
      (rightPriority.attendance ?? 0) - (leftPriority.attendance ?? 0) ||
      left.id.localeCompare(right.id)
    );
  });
}

export function clusterPreviewOverflow(memberCount: number, previewCount = 3) {
  return Math.max(0, memberCount - previewCount);
}

export function markerVisualSize(kind: MapPointKind, tier: "close" | "medium" | "far" | "micro" = "close") {
  if (kind === "planning") return 24;
  if (tier === "micro") return kind === "person" ? 9 : 11;
  if (kind === "person") return tier === "close" ? 24 : tier === "medium" ? 20 : 17;
  return tier === "close" ? 36 : tier === "medium" ? 32 : 30;
}

function validPoint(point: ClusterPoint) {
  return (
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    point.latitude >= -90 &&
    point.latitude <= 90 &&
    point.longitude >= -180 &&
    point.longitude <= 180
  );
}

function mercatorY(latitude: number) {
  const safeLatitude = Math.max(
    -MAX_MERCATOR_LATITUDE,
    Math.min(MAX_MERCATOR_LATITUDE, latitude),
  );
  const radians = (safeLatitude * Math.PI) / 180;
  return (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2;
}

function latitudeFromMercatorY(y: number) {
  const normalized = Math.max(0, Math.min(1, y));
  return (Math.atan(Math.sinh(Math.PI * (1 - 2 * normalized))) * 180) / Math.PI;
}

function wrappedLongitude(longitude: number) {
  return ((((longitude + 180) % 360) + 360) % 360) - 180;
}

function wrappedLongitudeDelta(longitude: number, center: number) {
  return wrappedLongitude(longitude - center);
}

/** Collect friend candidates without rebuilding a radius-one cluster hierarchy. */
export function pointsInMapViewport(points: ClusterPoint[], viewport: ClusterViewport) {
  const buffered = {
    ...viewport,
    width: viewport.width + VIEWPORT_MARKER_BUFFER * 2,
    height: viewport.height + VIEWPORT_MARKER_BUFFER * 2,
  };
  if (!Number.isFinite(viewport.zoom) || viewport.zoom < 0 ||
      !Number.isFinite(viewport.width) || viewport.width <= 0 ||
      !Number.isFinite(viewport.height) || viewport.height <= 0) return [];
  const [[west, south, east, north]] = viewportBoxes(buffered, viewport.centerLongitude);
  return points.filter((point) => {
    if (!validPoint(point) || point.latitude < south || point.latitude > north)
      return false;
    const longitude = wrappedLongitudeDelta(point.longitude, viewport.centerLongitude);
    return longitude >= west && longitude <= east;
  });
}

function viewportBoxes(
  viewport: ClusterViewport,
  indexLongitude: number,
): [number, number, number, number][] {
  const { centerLatitude, zoom, width, height } = viewport;
  const worldSize = 256 * 2 ** Math.min(zoom, CLUSTER_MAX_ZOOM + 1);
  const longitudeRadius = Math.min(180, (width / 2 / worldSize) * 360);
  const centerY = mercatorY(centerLatitude);
  const latitudeRadius = height / 2 / worldSize;
  const north = latitudeFromMercatorY(centerY - latitudeRadius);
  const south = latitudeFromMercatorY(centerY + latitudeRadius);
  const center = wrappedLongitudeDelta(viewport.centerLongitude, indexLongitude);
  return [[center - longitudeRadius, south, center + longitudeRadius, north]];
}

function featuresInBounds(
  index: Supercluster<ClusterPoint>,
  boxes: [number, number, number, number][],
  zoom: number,
) {
  const features = boxes.flatMap((box) => index.getClusters(box, zoom));
  const unique = new Map<string, (typeof features)[number]>();
  for (const feature of features) {
    const props = feature.properties;
    const key =
      props && "cluster" in props && props.cluster
        ? `cluster:${props.cluster_id}`
        : `point:${(props as ClusterPoint | null)?.id ?? feature.id ?? ""}`;
    unique.set(key, feature);
  }
  return [...unique.values()];
}

function materializeGroups(
  index: Supercluster<ClusterPoint>,
  features: ReturnType<typeof featuresInBounds>,
  centerLongitude: number,
  cache?: ClusterIndexCache,
): MapPointGroup[] {
  // A cluster id is stable only within its own immutable Supercluster index.
  // Retain just the last visible set, not every leaf at every zoom level.
  const previous = cache?.visible.get(index);
  const visible = cache ? new Map<number, MapPointGroup>() : undefined;
  if (visible) cache?.visible.set(index, visible);
  return features
    .map((feature) => {
      const [longitude, latitude] = feature.geometry.coordinates;
      const properties = feature.properties;
      if (properties && "cluster" in properties && properties.cluster) {
        const prior = previous?.get(properties.cluster_id);
        if (prior) {
          visible?.set(properties.cluster_id, prior);
          return prior;
        }
        const members = index
          .getLeaves(properties.cluster_id, Infinity)
          .map((leaf) => leaf.properties)
          .filter(
            (member): member is ClusterPoint =>
              !!member && typeof member.id === "string",
          )
          .sort((a, b) => a.id.localeCompare(b.id));
        const group = {
          id: `map-group:${members.map((point) => point.id).join("|")}`,
          latitude,
          longitude: wrappedLongitude(longitude + centerLongitude),
          members,
          clusterId: properties.cluster_id,
          expansionZoom: index.getClusterExpansionZoom(properties.cluster_id),
        };
        visible?.set(properties.cluster_id, group);
        return group;
      }
      const point = properties as ClusterPoint;
      return {
        id: `map-group:${point.id}`,
        latitude,
        longitude: wrappedLongitude(longitude + centerLongitude),
        members: [point],
      };
    })
    .filter((group) => group.members.length > 0)
    .sort((a, b) => a.id.localeCompare(b.id));
}

function buildIndex(
  points: ClusterPoint[],
  radius: number,
  centerLongitude: number,
) {
  return new Supercluster<ClusterPoint>({
    minZoom: CLUSTER_MIN_ZOOM,
    maxZoom: CLUSTER_MAX_ZOOM,
    minPoints: 2,
    radius,
    extent: 256,
  }).load(
    points.map((point) => ({
      type: "Feature" as const,
      id: point.id,
      properties: { ...point },
      geometry: {
        type: "Point" as const,
        // Work in a local longitude frame centered at zero. Keeping all index
        // points inside [-180, 180] lets Supercluster query both sides of the
        // antimeridian without wrapping one side out of its search bounds.
        coordinates: [
          wrappedLongitudeDelta(point.longitude, centerLongitude),
          point.latitude,
        ] as [number, number],
      },
    })),
  );
}

/** Reuse the indexed coordinates across committed camera moves and display changes. */
export class ClusterIndexCache {
  private readonly byPoints = new WeakMap<ClusterPoint[], Map<string, Supercluster<ClusterPoint>>>();
  readonly visible = new WeakMap<Supercluster<ClusterPoint>, Map<number, MapPointGroup>>();

  get(points: ClusterPoint[], radius: number, longitude: number) {
    let indexes = this.byPoints.get(points);
    if (!indexes) {
      indexes = new Map();
      this.byPoints.set(points, indexes);
    }
    const key = `${radius}:${longitude}`;
    const index = indexes.get(key) ?? buildIndex(points.filter(validPoint), radius, longitude);
    indexes.delete(key);
    indexes.set(key, index);
    const oldest = indexes.keys().next();
    if (indexes.size > 8 && !oldest.done) indexes.delete(oldest.value);
    return index;
  }
}

/**
 * Clusters valid readable points using Supercluster. If an unusually dense view
 * still has over 150 rendered features, progressively lower the cluster zoom
 * and widen its radius so points remain represented instead of being dropped.
 */
export function clusterMapPoints(
  points: ClusterPoint[],
  viewport: ClusterViewport,
  radius = 24,
  cache?: ClusterIndexCache,
): MapPointGroup[] {
  const { centerLatitude, centerLongitude, zoom, width, height } = viewport;
  if (
    !Number.isFinite(centerLatitude) ||
    !Number.isFinite(centerLongitude) ||
    !Number.isFinite(zoom) ||
    zoom < 0 ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    !Number.isFinite(radius) ||
    radius <= 0
  )
    return [];

  if (!points.length) return [];
  // Keep the projection seam away from the camera. Reuse one longitude frame
  // during local movement, and center wide views exactly to avoid splitting them.
  const frameLongitude = cache ? Math.round(centerLongitude / 90) * 90 : centerLongitude;
  const frameBoxes = viewportBoxes(viewport, frameLongitude);
  const useFrame = frameBoxes.every(([west, , east]) => west > -135 && east < 135);
  const indexLongitude = useFrame ? frameLongitude : centerLongitude;
  const boxes = useFrame ? frameBoxes : viewportBoxes(viewport, indexLongitude);
  const indexAt = (indexRadius: number) =>
    cache?.get(points, indexRadius, indexLongitude) ??
    buildIndex(points.filter(validPoint), indexRadius, indexLongitude);
  const requestedZoom = Math.floor(Math.min(zoom, CLUSTER_MAX_ZOOM + 1));
  let clusterRadius = Math.max(1, radius);
  let index = indexAt(clusterRadius);

  for (let level = requestedZoom; level >= CLUSTER_MIN_ZOOM; level--) {
    const features = featuresInBounds(index, boxes, level);
    if (features.length <= MAX_RENDERED_MAP_FEATURES)
      return materializeGroups(index, features, indexLongitude, cache);
  }

  for (clusterRadius *= 2; clusterRadius <= 4096; clusterRadius *= 2) {
    index = indexAt(clusterRadius);
    const features = featuresInBounds(index, boxes, CLUSTER_MIN_ZOOM);
    if (features.length <= MAX_RENDERED_MAP_FEATURES)
      return materializeGroups(index, features, indexLongitude, cache);
  }

  // A very large, globally dispersed data set can exceed the cap even at the
  // widest radius. Keep every point in one explicit aggregate instead of
  // silently dropping markers or exposing only an arbitrary first page.
  const allVisible = featuresInBounds(index, boxes, CLUSTER_MIN_ZOOM);
  if (allVisible.length <= MAX_RENDERED_MAP_FEATURES)
    return materializeGroups(index, allVisible, indexLongitude);
  const flattened = materializeGroups(
    index,
    allVisible,
    indexLongitude,
  ).flatMap((group) => group.members);
  return flattened.length
    ? [
        {
          id: `map-group:${flattened
            .map((point) => point.id)
            .sort()
            .join("|")}`,
          latitude: centerLatitude,
          longitude: wrappedLongitude(centerLongitude),
          members: flattened.sort((a, b) => a.id.localeCompare(b.id)),
          expansionZoom: CLUSTER_MAX_ZOOM + 1,
        },
      ]
    : [];
}

/** The exact Beacon/category/people counts used by both native and web badges. */
export function clusterCategoryMix(
  members: ClusterPoint[],
): ClusterCategoryCount[] {
  const categories = new Map<Category | "People", number>();
  for (const member of members) {
    const key = member.kind === "person" ? "People" : member.category;
    if (key) categories.set(key, (categories.get(key) ?? 0) + 1);
  }
  return [...CATEGORIES, "People" as const]
    .map((category) => ({ category, count: categories.get(category) ?? 0 }))
    .filter((item) => item.count > 0);
}

/** Produces a narrow longitude arc for clusters that cross the date line. */
export function clusterBounds(
  members: ClusterPoint[],
): MapClusterBounds | null {
  const valid = members.filter(validPoint);
  if (!valid.length) return null;
  const latitudes = valid.map((point) => point.latitude);
  const longitudes = valid
    .map((point) => ((point.longitude % 360) + 360) % 360)
    .sort((a, b) => a - b);
  let largestGap = -1;
  let gapAfter = 0;
  for (let index = 0; index < longitudes.length; index++) {
    const current = longitudes[index];
    const next =
      index === longitudes.length - 1
        ? longitudes[0] + 360
        : longitudes[index + 1];
    const gap = next - current;
    if (gap > largestGap) {
      largestGap = gap;
      gapAfter = index;
    }
  }
  const west360 = longitudes[(gapAfter + 1) % longitudes.length];
  const east360 = longitudes[gapAfter];
  const west = wrappedLongitude(west360);
  const east = wrappedLongitude(east360);
  const longitudeSpan = Math.max(0, 360 - largestGap);
  return {
    north: Math.max(...latitudes),
    south: Math.min(...latitudes),
    west,
    east,
    longitudeSpan,
    centerLongitude: wrappedLongitude(west + longitudeSpan / 2),
  };
}

/** Keep the established age-label wording while using only real session time. */
export function formatLocationAge(updatedAt: string | null, now = Date.now()) {
  if (!updatedAt) return null;
  const updated = Date.parse(updatedAt);
  if (!Number.isFinite(updated) || updated > now) return null;
  const minutes = Math.floor((now - updated) / 60_000);
  return minutes < 1
    ? "now"
    : minutes < 60
      ? `${minutes}m ago`
      : `${Math.floor(minutes / 60)}h ago`;
}
