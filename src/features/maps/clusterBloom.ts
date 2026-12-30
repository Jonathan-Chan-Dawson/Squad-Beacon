import {
  beaconPetalLimit,
  bloomPetalOffset,
  friendSatelliteLimit,
  clusterCountLabel,
  clusterCountWidth,
  clusterCountParts,
} from "./clusterLayout";
import type { NativeMapPresentation } from "./nativeMapPresentation";
import { markerVisualSize, type ClusterPoint } from "./cluster";
import { beaconProjectionDimensions } from "./projector";

type Offset = { x: number; y: number };

// Only combine like-for-like Beacons. Friends and decisions have distinct
// counts and actions, and regional signals retain their wider zoom treatment.
export function denseBeaconCount(item: NativeMapPresentation, hasCountSpace: boolean) {
  const total = item.beacons.length;
  // Preserve a hosted preview when it fits. Under pressure the total must
  // remain visible even if there is no room for a separate count label.
  return (item.scale === "close" || item.scale === "medium") &&
    total >= 6 && total === item.group.members.length &&
    (!item.owned.length || total >= 30 || !hasCountSpace)
    ? total : 0;
}
type Box = Offset & { width: number; height: number };
const intersects = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + 2 &&
  Math.abs(a.y - b.y) < (a.height + b.height) / 2 + 2;

export function stellarDiameter(count: number) {
  return Math.min(56, Math.round(18 + 15 * Math.log10(Math.max(2, count) / 2)));
}

// All signal paths share a 100 × 100 view box.
export const STELLAR_OUTLINE = "M50 4Q57 39 96 50Q57 61 50 96Q43 61 4 50Q43 39 50 4Z";
export const STELLAR_OPACITY = 0.9;
export type MapStarStops = readonly (readonly [offset: string, color: string])[];

export function miniStarStops(color: string): MapStarStops {
  return [["0%", "#E9F3FF"], ["42%", color], ["100%", color]];
}

export function clusterStarPaint(beacons: number, planning: number, people = 0) {
  const total = Math.max(1, beacons + planning + people);
  const blend = (warm: number, violet: number, ice: number) => {
    const channels = [16, 8, 0].map(shift => Math.round((
      ((warm >> shift) & 255) * beacons + ((violet >> shift) & 255) * planning +
      ((ice >> shift) & 255) * people
    ) / total).toString(16).padStart(2, "0"));
    return "#" + channels.join("");
  };
  const stops: MapStarStops = [
    ["0%", "#FFFFFF"],
    ["29%", blend(0xcfcaff, 0xffc1dd, 0x9ff6de)],
    ["48%", "#FFFFFF"],
    ["76%", blend(0xb2a8ff, 0xef9ac4, 0x72e4c3)],
    ["100%", blend(0x9185ea, 0xdb7fad, 0x59c7bf)],
  ];
  return { stops, stroke: blend(0xb29679, 0x8580aa, 0x8196bb), glow: stops[3][1] };
}
export const STELLAR_PERSON = "M50 43a13 13 0 1 0 0-26 13 13 0 0 0 0 26M23 84V73a27 27 0 0 1 54 0v11Z";
export const STELLAR_PEOPLE = "M42 40a9 9 0 1 0 0-18 9 9 0 0 0 0 18m22 3a8 8 0 1 0 0-16M22 70v-5a20 20 0 0 1 40 0v5zm46 0h11v-5a15 15 0 0 0-12-15";

/** Keep geographic anchors fixed, and reserve the count before placing secondary artwork. */
function calculateBloomGeometry(item: NativeMapPresentation, allowCity = item.allowCityPetals) {
  const beaconTotal = item.beacons.length;
  const planningTotal = item.planning.length;
  const activityTotal = beaconTotal + planningTotal;
  const peopleCount = item.people.length;
  const friendsOnly = activityTotal === 0;
  const grouped = activityTotal + peopleCount > 1;
  const street = item.scale === "close";
  const cityPetals = item.scale === "far" && allowCity && grouped && !friendsOnly;
  const distant = item.scale === "micro";
  const markerSize = !grouped
    ? markerVisualSize(friendsOnly ? "person" : "beacon", item.scale)
    : distant ? (friendsOnly ? 9 : 11)
    : friendsOnly ? (street ? 22 : 18)
    : street ? 23 : item.scale === "medium" ? 24 : 21;
  const clear = (box: Box) =>
    !item.decorationObstacles?.some((obstacle) => intersects(box, obstacle));
  const baseLimit = friendsOnly ? (street ? 4 : item.scale === "medium" ? 3 : 2) : item.scale === "far" && !cityPetals
    ? 1 : beaconPetalLimit(activityTotal, item.scale);
  const beaconSlots = 2;
  const members = friendsOnly ? item.people : planningTotal
    ? [...item.beacons.slice(0, beaconSlots), ...item.planning, ...item.beacons.slice(beaconSlots)]
    : item.beacons;
  let primary = grouped
    ? distant
      ? []
      : members.slice(0, baseLimit)
    : members;
  const petalOffsets = (count: number) =>
    primary
      .slice(0, count)
      .map((_, index) => {
        if (item.scale === "far" && !friendsOnly) {
          // Keep a low, symmetrical fan with the leading face on the beam.
          const half = (markerSize - 3) / 2;
          if (count === 3) return index === 0
            ? { x: 0, y: 4 }
            : { x: index === 1 ? -16 : 16, y: -2 };
          if (count === 2) return { x: index ? half : -half, y: 0 };
        }
        return bloomPetalOffset(index, count, markerSize);
      });
  let offsets = petalOffsets(primary.length);
  const petalBox = (point: Offset): Box => ({
    ...point,
    width: markerSize,
    height: markerSize,
  });
  const fontSize = street ? 10 : 9;
  const total = activityTotal + peopleCount;
  const regional = item.scale === "micro";
  const star = regional && !friendsOnly;
  const showTwo = street || item.scale === "medium";
  const visiblePlanning = showTwo && peopleCount && beaconTotal ? 0 : planningTotal;
  const width = clusterCountWidth(peopleCount, beaconTotal, fontSize, visiblePlanning, star);
  const height = street ? 20 : 18;
  const diameter = friendsOnly ? 18 : stellarDiameter(total);
  const signal = grouped && distant ? {
    x: 0, y: 0, width: diameter, height: diameter,
    glow: !friendsOnly && clear({ x: 0, y: 0, width: diameter + 4, height: diameter + 4 }),
  } : undefined;
  // A selected pin may share this anchor. Clear its face as well as the cluster.
  const sharedRadius = item.decorationObstacles?.reduce((radius, box) =>
    Math.abs(box.x) < 2 && Math.abs(box.y) < 2 && box.height <= 72
      ? Math.max(radius, box.height / 2) : radius, 0) ?? 0;
  const cityBeam = item.scale === "far" && grouped && beaconTotal > 0;
  const baseRadius = cityBeam ? 3 : 5;
  const countY = () =>
    Math.max(sharedRadius + height / 2 + 3, signal
      ? (signal.height + height) / 2 - 2
      : Math.ceil(
          Math.max(0, ...offsets.map(({ y }) => y + markerSize / 2)) +
            height / 2 +
            (cityBeam ? 5 + baseRadius + 2 : 5),
        ));
  const countBoxes = () => {
    const y = countY();
    if (item.scale === "far") {
      // Keep the count attached below its own artwork, even near screen edges.
      const limit = Math.max(0, width / 2 - 3);
      const shifts = [0];
      for (let dx = 4; dx < limit; dx += 4) shifts.push(-dx, dx);
      shifts.push(-limit, limit);
      return shifts.map(x => ({ x, y, width, height }));
    }
    const side = (width + (signal?.width ?? markerSize)) / 2 + (signal ? -1 : 3);
    if (signal) return [
      { x: 0, y }, { x: 0, y: -y },
      { x: -side, y: 0 }, { x: side, y: 0 },
    ].map(offset => ({ ...offset, width, height }));
    return [
      { x: 0, y },
      { x: 0, y: -y },
      { x: -width / 3, y },
      { x: width / 3, y },
      { x: -width / 3, y: -y },
      { x: width / 3, y: -y },
      { x: -side, y: 0 },
      { x: side, y: 0 },
    ].map((offset) => ({ ...offset, width, height }));
  };
  const findCount = () =>
    countBoxes().find(
      (box) =>
        clear(box) &&
        !offsets.some((offset) => intersects(box, petalBox(offset))),
    );
  // Counts yield to artwork. Never drop a petal just to fit a longer label.
  while (
    grouped &&
    primary.length > 1 &&
    offsets.some((offset) => !clear(petalBox(offset)))
  ) {
    primary = primary.slice(0, -1);
    offsets = petalOffsets(primary.length);
  }
  if (cityPetals && offsets.some(offset => !clear(petalBox(offset))))
    return calculateBloomGeometry(item, false);
  // Regional labels are fixed to the star. Resolve conflicts by merging groups.
  const fixedCount = regional && (grouped || star);
  const availableCountBox = fixedCount
    ? { x: 0, y: ((signal?.height ?? markerSize) + height) / 2, width, height }
    : grouped ? findCount() : undefined;
  let countBox: Box = availableCountBox ?? { x: 0, y: countY(), width, height };
  const projector = (() => {
    if (distant || friendsOnly || !primary.length || !beaconTotal && item.scale === "far") return undefined;
    const x =
      offsets.reduce((sum, offset) => sum + offset.x, 0) / offsets.length;
    const bottom = Math.max(...offsets.map(({ y }) => y + markerSize / 2));
    const dimensions = beaconProjectionDimensions(street ? "close" : item.scale === "far" ? "far" : "medium");
    if (!grouped) return { x, top: bottom - 5, ...dimensions, baseRadius };
    // Keep the base close to the cluster and leave room for its total.
    for (const [width, height, belowFace] of cityBeam ? [
      [primary.length === 2 ? 24 : 17, 10, 5],
      [15, 8, 4],
    ] : [
      [dimensions.width, dimensions.height, 5],
      [street ? 28 : 22, street ? 14 : 10, 3],
    ]) {
      const top = bottom + belowFace - height;
      const box = { x, y: top + (height + baseRadius) / 2, width, height: height + baseRadius };
      if (!clear(box)) continue;
      if (availableCountBox && intersects(box, countBox)) {
        const lowerCount = { ...countBox, y: countBox.y + belowFace + 2 };
        if (
          countBox.y < bottom ||
          intersects(box, lowerCount) ||
          !clear(lowerCount)
        )
          continue;
        countBox = lowerCount;
      }
      return { x, top, width, height, baseRadius, opacity: cityBeam ? 0.61 : dimensions.opacity };
    }
    return undefined;
  })();

  const countBadge = availableCountBox
    ? {
        total,
        offset: { x: countBox.x, y: countBox.y },
        width,
        height,
        text: clusterCountLabel(peopleCount, beaconTotal, visiblePlanning, star),
        parts: clusterCountParts(peopleCount, beaconTotal, visiblePlanning, star),
        activation: friendsOnly ? ("friends" as const) : ("cluster" as const),
        peopleCount,
        beaconTotal,
        planningTotal,
        fontSize,
      }
    : undefined;
  const satellites: ClusterPoint[] = [];
  const satelliteOffsets: Offset[] = [];
  const satelliteSize = item.scale === "far" ? 16 : street ? 15 : 14;
  if (!distant && grouped && !friendsOnly && primary.length) {
    const reach = Math.ceil(markerSize / 2 + satelliteSize / 2 + 3);
    const top = item.scale === "far" ? -reach + (primary.length === 3 ? 0 : 2)
      : Math.min(...offsets.map(offset => offset.y)) - reach;
    const previews = item.people.slice(0, friendSatelliteLimit(primary.length, item.scale));
    const slots = [
      ...(previews.length === 2 ? [-0.5, 0.5] : [0, -1, 1]).map(i => ({ x: i * (satelliteSize + 2), y: top })),
      { x: -reach, y: -12 },
      { x: reach, y: -12 },
      { x: -reach, y: 5 },
      { x: reach, y: 5 },
      { x: -11, y: -reach },
      { x: 11, y: -reach },
      { x: -reach - 10, y: -reach + 4 },
      { x: reach + 10, y: -reach + 4 },
      { x: -reach - 12, y: 8 },
      { x: reach + 12, y: 8 },
    ];
    const identities = primary.flatMap((point, index) =>
      item.owned.some((owned) => owned.id === point.id)
        ? [
            {
              x: offsets[index].x + markerSize * 0.4,
              y: offsets[index].y + markerSize * 0.38,
              width: 10,
              height: 10,
            },
          ]
        : [],
    );
    const previewSlots = item.scale === "far" ? slots.slice(0, previews.length) : slots;
    for (const point of previews) {
      const offset = previewSlots.find((slot) => {
        const box = { ...slot, width: satelliteSize, height: satelliteSize };
        return (
          clear(box) &&
          (!availableCountBox || !intersects(box, countBox)) &&
          !identities.some((identity) => intersects(box, identity)) &&
          !offsets.some(
            (petal) =>
              Math.hypot(slot.x - petal.x, slot.y - petal.y) <
              (markerSize + satelliteSize) / 2 + 1,
          ) &&
          !satelliteOffsets.some(
            (other) =>
              Math.hypot(slot.x - other.x, slot.y - other.y) <
              satelliteSize + 2,
          )
        );
      });
      if (!offset) break;
      satellites.push(point);
      satelliteOffsets.push(offset);
    }
  }

  const center = grouped || star
    ? Math.ceil(
        Math.max(
          30,
          ...offsets.map(
            ({ x, y }) => Math.max(Math.abs(x), Math.abs(y)) + markerSize / 2,
          ),
          ...satelliteOffsets.map(
            ({ x, y }) =>
              Math.max(Math.abs(x), Math.abs(y)) + satelliteSize / 2,
          ),
          availableCountBox ? Math.abs(countBox.x) + width / 2 : 0,
          availableCountBox ? Math.abs(countBox.y) + height / 2 : 0,
          projector
            ? Math.max(
                Math.abs(projector.x) + projector.width / 2,
                Math.abs(projector.top),
                Math.abs(projector.top + projector.height + projector.baseRadius),
              )
            : 0,
          signal ? Math.max(Math.abs(signal.x), Math.abs(signal.y)) + signal.width / 2 : 0,
        ),
      ) + 2
    : Math.max(
        22,
        projector ? Math.ceil(projector.top + projector.height + projector.baseRadius) : 0,
      );
  const shadowSize =
    grouped &&
    !distant &&
    primary.length &&
    !item.decorationObstacles?.some((box) =>
      intersects(box, {
        x: 0,
        y: 0,
        width: markerSize + 30,
        height: markerSize + 30,
      }),
    )
      ? markerSize + 30
      : 0;
  return {
    size: center * 2,
    center,
    markerSize,
    primary,
    offsets,
    friendsOnly,
    shadowSize,
    shadowLeft: center - shadowSize / 2,
    shadowTop: center - shadowSize / 2 + 1,
    satellites,
    satelliteOffsets,
    satelliteSize,
    countBadge,
    signal,
    distant,
    projector,
  };
}
const geometryCache = new WeakMap<
  NativeMapPresentation,
  {
    obstacles: NativeMapPresentation["decorationObstacles"];
    allowCityPetals: NativeMapPresentation["allowCityPetals"];
    value: ReturnType<typeof calculateBloomGeometry>;
  }
>();
/** Immutable presentation geometry is reused by rendering, revision keys, and native overlays. */
export function bloomGeometry(item: NativeMapPresentation) {
  const cached = geometryCache.get(item);
  if (cached && cached.obstacles === item.decorationObstacles && cached.allowCityPetals === item.allowCityPetals)
    return cached.value;
  const value = calculateBloomGeometry(item);
  geometryCache.set(item, {
    obstacles: item.decorationObstacles,
    allowCityPetals: item.allowCityPetals,
    value,
  });
  return value;
}

/** Hide new decorations when existing artwork occupies their corner; never move petals. */
export function petalBookmarkVisible(
  geometry: ReturnType<typeof bloomGeometry>,
  index: number,
) {
  const size = geometry.markerSize;
  const origin = geometry.offsets[index];
  if (size < 24 || !origin) return false;
  const x = origin.x + size * 0.4;
  const y = origin.y - size * 0.35;
  const radius = size * 0.22;
  return (
    !geometry.offsets.some(
      (other, i) =>
        i !== index && Math.hypot(other.x - x, other.y - y) < size / 2 + radius,
    ) &&
    !geometry.satelliteOffsets.some(
      (other) =>
        Math.hypot(other.x - x, other.y - y) <
        geometry.satelliteSize / 2 + radius,
    )
  );
}

export function mapLabelObstacles(items: readonly NativeMapPresentation[]) {
  return items.map(item => {
    const geometry = bloomGeometry(item);
    const single = item.group.members.length === 1;
    const size = single
      ? geometry.markerSize + (geometry.projector?.height ?? 0)
      : geometry.size;
    return {
      id: single ? item.group.members[0].id : item.group.id,
      latitude: item.group.latitude,
      longitude: item.group.longitude,
      size,
    };
  });
}

export function bloomAccessibilityLabel(item: NativeMapPresentation) {
  const beacons = item.beacons.length,
    people = item.people.length,
    planning = item.planning.length;
  if (item.group.members.length === 1 && planning)
    return `Map planning: ${item.planning[0].title ?? "Activity"}. Open planning preview`;
  if (new Set(item.group.members.map((member) => member.id)).size <= 1)
    return beacons
      ? "Map Beacon. Open Beacon preview"
      : "Map person. Open person preview";
  return `Map cluster: ${beacons} beacons, ${people} nearby friends${planning ? `, ${planning} planning items` : ""}. ${people ? "Nearby shared friend locations; proximity does not indicate Beacon attendance. " : ""}${beacons + people + planning > 5 ? "Open searchable cluster explorer" : "Open nearby cluster explorer"}`;
}
