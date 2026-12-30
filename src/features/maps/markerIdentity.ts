import { friendIds } from "@/src/shared/domain";
import { isDropIn } from "@/src/features/dropIn/dropIn";
import type { Availability } from "@/src/theme/data";
import type { Activity, Data } from "@/src/shared/types";
import { canReadBeaconActivity } from "@/src/features/beacons/beaconModules";
import { isBeaconLive } from "@/src/features/beacons/beaconLive";
import { isApprovedGoing } from "@/src/features/beacons/permissions";
import { communityTypeLabel } from "@/src/features/social/communityPresentation";
import type { MapContextPoint } from "./contextFilters";
import { mapPointOffset } from "./mapPointOffset";
import { matchesSearch } from "@/src/shared/search";
import { planningKindColors, planningKindLabels } from "@/src/features/planning/planningLabels";

export type BeaconMarkerState = {
  dropIn?: boolean;
  owned: boolean;
  saved: boolean;
  friendHosted: boolean;
  squadHosted: boolean;
  live: boolean;
  participatingLive: boolean;
  joined?: boolean;
  lifecycle?: "upcoming" | "soon" | "live" | "ended" | "completed" | "cancelled";
  light?: number;
  count?: number;
  response?: "invited" | "requested" | "interested";
  favoriteHost?: boolean;
  friendsGoing?: boolean;
  interest?: boolean;
};
export const EMPTY_MARKER_STATE: BeaconMarkerState = {
  owned: false,
  saved: false,
  friendHosted: false,
  squadHosted: false,
  live: false,
  participatingLive: false,
};
export const BEACON_PULSE_DURATION = 2000;
export const BEACON_PULSE_SCALE = 1.45;
export const BEACON_PIN_RADIUS = 13;
export const COMPACT_BEACON_PIN_RADIUS = 9;
export const BEACON_PIN_TIP = { halfWidth: 9, height: 12, overlap: 2 };
export const COMPACT_BEACON_PIN_TIP = { halfWidth: 6, height: 7, overlap: 2 };
export const BEACON_PIN_LIGHT_INSET = 38;
export const BEACON_SELECTED_SCALE = 1.08;
export const BEACON_SELECTED_BEAM_HEIGHT = 24;
export const BEACON_LIVE_BEAM_HEIGHT = 24;
export const mapIdentityColors = {
  ownership: "#FFB547",
  joined: "#FFD462",
  friend: "#77B9FA",
  squad: "#68D6A2",
  other: "#A29AF5",
  personOther: "#94A3B8",
  selection: "#CBBBF8",
  cluster: "#FFF0D7",
  live: "#FF9F58",
  interest: "#FF83C5",
};

export function beaconRelationship(state?: BeaconMarkerState | null) {
  return state?.owned ? "ownership" : state?.joined || state?.participatingLive ? "joined" : state?.squadHosted ? "squad" : state?.friendHosted ? "friend" : "other";
}

export function tintMapColor(base: string, tint: string, strength = 0.16) {
  if (!/^#[0-9a-f]{6}$/i.test(base) || !/^#[0-9a-f]{6}$/i.test(tint)) return base;
  return "#" + [1, 3, 5].map((offset) => {
    const a = parseInt(base.slice(offset, offset + 2), 16);
    const b = parseInt(tint.slice(offset, offset + 2), 16);
    return Math.round(a + (b - a) * strength).toString(16).padStart(2, "0");
  }).join("");
}

export function beaconMarkerColor(state?: BeaconMarkerState | null) {
  if (state?.dropIn && state.live && !quietBeacon(state)) return "#76E6C7";
  return mapIdentityColors[beaconRelationship(state)];
}


export const MAP_BADGE_SURFACE = "#15182A";

// Keep glyph contrast independent of the basemap and the user's app palette.
// The outer ring carries the lifecycle, the face carries the relationship.
export function beaconSignal(state: BeaconMarkerState | null | undefined) {
  const tone = beaconMarkerColor(state);
  return quietBeacon(state)
    ? { fill: MAP_BADGE_SURFACE, ink: "#DADCE7", ring: state?.lifecycle === "cancelled" ? "#D4969D" : tone }
    : { fill: tone, ink: MAP_BADGE_SURFACE, ring: MAP_BADGE_SURFACE };
}

// Filled, pixel-sized silhouettes use the same centered 16-unit canvas.
const beaconSymbols = {
  ownership: ["#FFDE58", "beacon-ownership-star", "M8 1 10 5.6 15 6 11.2 9.4 12.3 14.5 8 11.8 3.7 14.5 4.8 9.4 1 6 6 5.6Z"],
  joined: ["#FFD462", "beacon-joined-badge", "M1 8 3 6 6.2 9.2 13 2.5 15 4.5 6.2 13.5Z"],
  friend: ["#8BCCFF", "beacon-friend-badge", "M8 1a3 3 0 1 1 0 6 3 3 0 1 1 0-6M2 14Q2 8 8 8T14 14Z"],
  squad: ["#68F0B3", "beacon-squad-badge", "M5 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5M11 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5M0 14Q0 8 5 8T10 14ZM9 8.5Q16 6 16 14H11Q11 11 9 8.5"],
  live: ["#FF9773", "beacon-live-badge", "M8 5.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5M3 2Q-3 8 3 14L4.7 12Q.5 8 4.7 4ZM13 2Q19 8 13 14L11.3 12Q15.5 8 11.3 4Z"],
  soon: ["#FFCB72", "beacon-starting-badge", "M8 1a7 7 0 1 1 0 14A7 7 0 1 1 8 1M7 3v6l4 2 1-2-3-1.5V3Z"],
  cancelled: ["#FF9B9B", "beacon-cancelled-badge", "M2 4 4 2 8 6 12 2 14 4 10 8 14 12 12 14 8 10 4 14 2 12 6 8Z"],
  saved: ["#CBB3FF", "beacon-saved-bookmark", "M3 2Q3 1 4 1H12Q13 1 13 2V15L8 12 3 15Z"],
  invited: ["#94DBFF", "beacon-invited-badge", "M1 3H15L8 8ZM1 5 8 10 15 5V13H1Z"],
  requested: ["#FFC284", "beacon-pending-badge", "M3 1H13V4L9 8 13 12V15H3V12L7 8 3 4ZM5 3 8 6 11 3Z"],
  favorite: ["#FF94C6", "beacon-favorite-host-badge", "M8 14 2 8C-2 3 4-1 8 4 12-1 18 3 14 8Z"],
  interest: ["#FFADE9", "beacon-interest-badge", "M8 0Q9 7 16 8 9 9 8 16 7 9 0 8 7 7 8 0"],
} as const;

export function beaconGlyphSize(faceSize: number) {
  return Math.min(30, Math.round(faceSize * 0.53));
}

export function beaconMarkerSlots(state: BeaconMarkerState, options: {
  size: number; street?: boolean; selected?: boolean; crowded?: boolean; petal?: boolean;
  showRelevance?: boolean; publicMarker?: boolean; count?: boolean;
}) {
  const { size, street, crowded, petal, showRelevance = true } = options;
  type Kind = keyof typeof beaconSymbols;
  const identity = beaconRelationship(state);
  const personal = identity === "ownership" || identity === "joined";
  const status = state.lifecycle === "cancelled" ? "cancelled" : state.live ? "live"
    : state.lifecycle === "soon" ? "soon" : undefined;
  const detail = state.response === "invited" ? "invited" : state.response === "requested" ? "requested"
    : !showRelevance ? undefined : state.saved ? "saved" : state.favoriteHost ? "favorite"
    : state.friendsGoing ? "friend" : state.interest || state.response === "interested" ? "interest" : undefined;
  const diameter = petal ? 12 : street ? 14 : 12;
  const badge = (kind: Kind, slot: "identity" | "context" | "saved" | "lifecycle", right: boolean) => {
    const [color, testId, path] = beaconSymbols[kind];
    return { kind, slot, color, testId, path, diameter, glyphSize: diameter - 3,
      left: right ? size - diameter : -4,
      top: slot === "lifecycle" ? -4 : size - diameter };
  };
  const result: ReturnType<typeof badge>[] = [];
  if (identity !== "other" && (!petal || personal)) result.push(badge(identity, "identity", false));
  if (!petal && detail && detail !== identity && (!result.length || (street && !crowded && !options.count)))
    result.push(badge(detail, detail === "saved" ? "saved" : "context", true));
  if (!petal && status && size >= 29) result.push(badge(status, "lifecycle", true));
  return result;
}

export function quietBeacon(state: BeaconMarkerState | null | undefined) {
  return state?.lifecycle === "ended" || state?.lifecycle === "completed" || state?.lifecycle === "cancelled";
}

export const planningMarkerArtwork = {
  idea: { color: "#7DCEFF", path: "M9 17v-1.5C9 13.5 5 13 5 8.5a7 7 0 1 1 14 0c0 4.5-4 5-4 7V17ZM9 20h6m-5 3h4", label: "Suggested Beacon" },
  ping: { color: planningKindColors.ping, path: "M12 12h.01M9 9a4.24 4.24 0 0 0 0 6m6-6a4.24 4.24 0 0 1 0 6M6 6a8.49 8.49 0 0 0 0 12m12-12a8.49 8.49 0 0 1 0 12", label: planningKindLabels.ping },
  time: { color: planningKindColors.time, path: "M7 3v4m10-4v4M4 10h16M10 20H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4m2 6a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-5-2v2l1 1", label: planningKindLabels.time },
  vote: { color: planningKindColors.vote, path: "M4 13h16l2 3v5H2v-5l2-3Zm4 0 3-10 8 3-2 7m-7-5 2 2 4-3M8 17h8", label: planningKindLabels.vote },
  draw: { color: planningKindColors.draw, path: "M3 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4m-6 6H5a2 2 0 0 1-2-2V5m3 1h.01M9 9h.01m3 3h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm1 3h.01m6 4h.01", label: planningKindLabels.draw },
} as const;

export function planningSignal(kind: keyof typeof planningMarkerArtwork) {
  const tone = planningMarkerArtwork[kind].color;
  return kind === "idea"
    ? { fill: MAP_BADGE_SURFACE, ink: tone, ring: tone }
    : { fill: tone, ink: MAP_BADGE_SURFACE, ring: MAP_BADGE_SURFACE };
}

export function planningFaceSize(street: boolean, selected: boolean) {
  return selected ? 28 : street ? 24 : 22;
}

export function planningDeadlineSoon(deadline: string | undefined, now: number) {
  const before = Date.parse(deadline ?? "") - now;
  return before > 0 && before <= 30 * 60_000;
}

export function publicBeaconMarkerState(summary: MapContextPoint["publicSummary"], now: number): BeaconMarkerState {
  if (!summary) return EMPTY_MARKER_STATE;
  const before = Date.parse(summary.starts_at) - now;
  const end = Date.parse(summary.ends_at);
  const live = before <= 0 && end > now;
  return {
    ...EMPTY_MARKER_STATE,
    count: Number.isInteger(summary.accepted_seat_count) && summary.accepted_seat_count >= 0 ? summary.accepted_seat_count : undefined,
    joined: summary.viewer_response === "going",
    live,
    response: summary.viewer_response === "requested" ? "requested" : undefined,
    lifecycle: live ? "live" : end <= now ? "ended" : before > 30 * 60_000 ? "upcoming" : before > 0 ? "soon" : undefined,
    light: before > 86_400_000 ? 0.75 : before > 30 * 60_000 ? 0.9 : 1,
  };
}

export function beaconPinEmphasis(
  state: BeaconMarkerState | null | undefined,
  _selected: boolean,
  _categoryColor: string,
  compact = false,
) {
  const relationship = beaconRelationship(state);
  if (quietBeacon(state) || (relationship !== "ownership" && relationship !== "joined")) return null;
  const color = mapIdentityColors[relationship];
  const level = relationship === "ownership" ? 1 : 2;
  const intensity = (state?.light ?? 1) * (level === 1 ? 1 : 0.8);
  return {
    level, color, core: color,
    beamHeight: compact ? 17 : BEACON_SELECTED_BEAM_HEIGHT,
    beamWidth: compact ? 13 : 18,
    coreWidth: compact ? 2 : 3,
    beamOpacity: (compact ? 0.46 : 0.66) * intensity,
    glowOpacity: (compact ? 0.17 : 0.28) * intensity,
  };
}

/** Scale the established priority effect as the map zooms out. */
export function distantBeaconPinEmphasis(
  lighting: ReturnType<typeof beaconPinEmphasis> | null,
  tier: "medium" | "far" | "micro",
) {
  if (!lighting) return null;
  const beam = tier === "medium" ? 0.66 : 0;
  return {
    ...lighting,
    beamHeight: Math.round(lighting.beamHeight * beam),
    beamWidth: Math.round(lighting.beamWidth * (tier === "far" ? 0.6 : 0.8)),
    coreWidth: Math.max(1, Math.round(lighting.coreWidth * (tier === "far" ? 0.55 : 0.75))),
    beamOpacity: lighting.beamOpacity * (tier === "far" ? 0.8 : 0.9),
    glowOpacity: lighting.glowOpacity * (tier === "medium" ? 0.8 : tier === "far" ? 0.48 : 0.35),
  };
}

export function beaconPulseStyle(
  state: BeaconMarkerState | null | undefined,
  _selected: boolean,
  _categoryColor: string,
) {
  return { color: beaconMarkerColor(state), opacity: 0.24, duration: BEACON_PULSE_DURATION };
}

/** Prepare once per authorized snapshot, never from another account's relationships. */
export function prepareMapIdentity(data: Data, viewerId: string | null) {
  const authorized = !!viewerId && data.viewer_id === viewerId;
  const squads = new Set<string>();
  const squadBeacons = new Set<string>();
  const goingByActivity = new Map<string, Data["rsvps"]>();
  const closeLists = new Set(authorized ? data.lists.filter(row => row.owner_id === viewerId && row.name.toLowerCase() === "close friends").map(row => row.id) : []);
  for (const row of authorized ? data.rsvps : []) {
    if (row.status !== "going") continue;
    const entries = goingByActivity.get(row.activity_id);
    if (entries) entries.push(row);
    else goingByActivity.set(row.activity_id, [row]);
  }
  if (authorized) {
    for (const row of data.squad_members) {
      if (row.user_id === viewerId) squads.add(row.squad_id);
    }
    for (const squad of data.squads) {
      if (squad.owner_id === viewerId) squads.add(squad.id);
    }
    for (const link of data.activity_social_links) {
      if (link.entity_type === "squad" && squads.has(link.entity_id))
        squadBeacons.add(link.activity_id);
    }
  }
  return {
    viewerId: authorized ? viewerId : null,
    rsvps: new Map(authorized
      ? data.rsvps.filter((row) => row.user_id === viewerId).reverse().map((row) => [row.activity_id, row] as const)
      : []),
    squads,
    goingByActivity,
    favoritePeople: new Set(authorized ? [
      ...data.favorites.filter(row => row.owner_id === viewerId && row.kind === "friend").map(row => row.target_id),
      ...data.list_members.filter(row => closeLists.has(row.list_id)).map(row => row.user_id),
    ] : []),
    publicIds: new Set(data.public_beacons.map(row => row.activity_id)),
    squadPeople: new Set(authorized ? [
      ...data.squad_members.filter((row) => squads.has(row.squad_id)).map((row) => row.user_id),
      ...data.squads.filter((row) => squads.has(row.id)).map((row) => row.owner_id),
    ] : []),
    squadBeacons,
    blockedHosts: new Set(
      authorized
        ? data.blocks.flatMap((row) =>
            row.blocker_id === viewerId
              ? [row.blocked_id]
              : row.blocked_id === viewerId
                ? [row.blocker_id]
                : [],
          )
        : [],
    ),
    excludedBeacons: new Set(
      authorized
        ? data.activity_exclusions
            .filter((row) => row.user_id === viewerId)
            .map((row) => row.activity_id)
        : [],
    ),
    friends: new Set(authorized ? friendIds(data, viewerId) : []),
    interests: authorized ? (data.profiles.find((row) => row.id === viewerId)?.interests ?? []) : [],
    saved: new Set(
      authorized
        ? data.beacon_favorites
            .filter((row) => row.owner_id === viewerId)
            .map((row) => row.activity_id)
        : [],
    ),
  };
}

export function personMarkerColor(id: string, lookup: ReturnType<typeof prepareMapIdentity>) {
  return mapIdentityColors[id === lookup.viewerId ? "ownership" : lookup.friends.has(id) ? "friend" : lookup.squadPeople.has(id) ? "squad" : "personOther"];
}

export const personMarkerBadges = {
  favorite: { glyph: "★", color: mapIdentityColors.ownership },
  interest: { glyph: "♥", color: mapIdentityColors.interest },
  squad: { glyph: "♟", color: mapIdentityColors.squad },
  live: { glyph: "◉", color: mapIdentityColors.live },
};

export type PersonMarkerBadge = keyof typeof personMarkerBadges;

export function beaconMarkerState(
  data: Data,
  activity: Activity,
  lookup: ReturnType<typeof prepareMapIdentity>,
  now: number,
): BeaconMarkerState {
  const viewer = lookup.viewerId;
  if (
    !viewer ||
    data.viewer_id !== viewer ||
    lookup.blockedHosts.has(activity.owner_id) ||
    lookup.excludedBeacons.has(activity.id) ||
    !canReadBeaconActivity(data, activity, viewer)
  )
    return EMPTY_MARKER_STATE;
  const owned = activity.owner_id === viewer;
  const live = isBeaconLive(activity, now);
  const rsvp = lookup.rsvps.get(activity.id);
  const joined = !owned && isApprovedGoing(activity, rsvp);
  const start = Date.parse(activity.starts_at);
  const end = Date.parse(activity.ends_at);
  const placeholder = !!(activity.plan_id && activity.plan_step && !activity.plan_started_at);
  const before = start - now;
  const lifecycle = activity.status === "cancelled" ? "cancelled"
    : activity.status === "completed" ? "completed"
    : live ? "live"
    : !placeholder && end <= now ? "ended"
    : !placeholder && before > 0 && before <= 30 * 60_000 ? "soon"
    : !placeholder && before > 0 ? "upcoming" : undefined;
  const going = new Set(
    (lookup.goingByActivity.get(activity.id) ?? [])
      .filter(row => !lookup.blockedHosts.has(row.user_id) && isApprovedGoing(activity, row))
      .map(row => row.user_id),
  );
  going.delete(activity.owner_id);
  return {
    owned,
    ...(isDropIn(activity) ? { dropIn: true } : {}),
    joined,
    lifecycle,
    light: lifecycle === "upcoming" ? before > 86_400_000 ? 0.75 : 0.9 : 1,
    count: Number.isInteger(activity.accepted_seat_count) && activity.accepted_seat_count! >= 0
      ? activity.accepted_seat_count : going.size ? going.size + 1 : undefined,
    response: !owned && !joined && (rsvp?.status === "invited" || rsvp?.status === "requested" || rsvp?.status === "interested") ? rsvp.status : undefined,
    favoriteHost: lookup.favoritePeople.has(activity.owner_id),
    friendsGoing: [...going].some(person => lookup.friends.has(person)),
    saved: lookup.saved.has(activity.id),
    friendHosted: lookup.friends.has(activity.owner_id),
    squadHosted:
      lookup.squadBeacons.has(activity.id) ||
      (activity.audience === "squad" && !!activity.audience_id && lookup.squads.has(activity.audience_id)),
    live,
    participatingLive: live && (owned || joined),
    interest: lookup.interests.some((interest) => matchesSearch(interest, activity.title, activity.category, activity.description)),
  };
}

export function markerStateLabel(state: BeaconMarkerState) {
  return [
    state.dropIn && "Drop-in Beacon",
    state.owned && "Your Beacon",
    state.saved && "Saved",
    state.interest && "Matches your interests",
    state.friendHosted && "Friend-hosted",
    state.squadHosted && !state.owned && "Your Squad",
    state.live ? "Live" : state.lifecycle === "soon" ? "Starting soon" : state.lifecycle,
    (state.joined || state.participatingLive) && !state.owned && "Going",
    state.response === "invited" && "Invited",
    state.response === "requested" && "Pending approval",
    state.count != null && `${state.count} confirmed participants`,
  ]
    .filter(Boolean)
    .join(", ");
}

export function mapBeaconMarkerStates(
  data: Data,
  activities: readonly Activity[],
  points: readonly MapContextPoint[] | undefined,
  lookup: ReturnType<typeof prepareMapIdentity>,
  now: number,
) {
  const states = new Map(activities.map((activity) => [
    activity.id, beaconMarkerState(data, activity, lookup, now),
  ]));
  for (const point of points ?? []) {
    if (point.publicBeaconId && !states.has(point.publicBeaconId))
      states.set(point.publicBeaconId, publicBeaconMarkerState(point.publicSummary, now));
    if (!point.stopNumber || !point.activityId || states.has(point.activityId)) continue;
    const activity = data.activities.find((row) => row.id === point.activityId);
    if (activity) states.set(activity.id, beaconMarkerState(data, activity, lookup, now));
  }
  return states;
}

export function mapPersonOpacity(ageLabel: string, selected: boolean) {
  return selected || ageLabel === "now" || !ageLabel ? 1
    : ageLabel.includes("h ago") || Number.parseInt(ageLabel, 10) >= 5 ? 0.72 : 1;
}

export function nextMapPlanStop(points: readonly MapContextPoint[], states: ReadonlyMap<string, BeaconMarkerState>) {
  return points.find(point => {
    if (!point.stopNumber || !point.activityId) return false;
    const phase = states.get(point.activityId)?.lifecycle;
    return phase === "upcoming" || phase === "soon";
  })?.id;
}
export function ownsMapBeacon(
  data: Data,
  activity: Activity,
  viewerId: string | null,
) {
  return (
    !!viewerId &&
    data.viewer_id === viewerId &&
    activity.owner_id === viewerId &&
    canReadBeaconActivity(data, activity, viewerId)
  );
}

export function friendLocationLabel(name: string, age: string) {
  const first = name.trim().split(/\s+/)[0] || "Friend";
  return `${first.length > 10 ? `${first.slice(0, 9)}…` : first} · ${age}`;
}

/** Greedy screen-space labels; never remove the underlying authorized avatar. */
export const BEACON_NAME_MAX_WIDTH = 104;

export function visibleMapLabels(
  points: readonly { id: string; kind: "beacon" | "person" | "planning"; latitude: number; longitude: number }[],
  singletons: ReadonlySet<string>,
  zoom: number,
  priority: (id: string) => number,
  obstacles: readonly { id: string; latitude: number; longitude: number; size: number }[] = [],
  mode: "stack" | "swarm" | "atmosphere" | "micro" = zoom >= 16 ? "stack" : zoom >= 12 ? "swarm" : "atmosphere",
) {
  const candidates = points.filter(point =>
    point.kind !== "planning" && singletons.has(point.id) &&
    (priority(point.id) === 0 || mode === "stack" ||
      (mode === "swarm" && point.kind === "beacon" && priority(point.id) <= 1)),
  );
  candidates.sort((left, right) => priority(left.id) - priority(right.id) || left.id.localeCompare(right.id));
  const accepted: typeof candidates = [];
  for (const point of candidates) {
    if (priority(point.id) !== 0 && obstacles.some(other => {
      if (point.id === other.id) return false;
      const { x, y } = mapPointOffset(other, point, zoom);
      const labelY = point.kind === "person" ? 23 : mode === "stack" ? 19 : 14;
      return Math.abs(x) < (BEACON_NAME_MAX_WIDTH + other.size) / 2 + 3 &&
        Math.abs(y - labelY) < other.size / 2 + 12;
    })) continue;
    if (accepted.some((other) => {
      const { x, y } = mapPointOffset(point, other, zoom);
      return Math.abs(x) < (point.kind === "beacon" || other.kind === "beacon" ? 112 : 94) && Math.abs(y) < 25;
    })) continue;
    accepted.push(point);
  }
  return new Set(accepted.map((point) => point.id));
}

export function visibleBeaconLabels(
  points: readonly { id: string; latitude: number; longitude: number }[],
  singletons: ReadonlySet<string>,
  zoom: number,
) {
  if (zoom < 12) return new Set<string>();
  const close = zoom >= 15;
  return new Set(points.filter((point) =>
    point.id.startsWith("beacon:") && singletons.has(point.id) &&
    !points.some((other) => {
      if (other.id === point.id) return false;
      const { x, y } = mapPointOffset(other, point, zoom);
      return close
        ? (Math.abs(x) < BEACON_NAME_MAX_WIDTH && Math.abs(y) < 20) ||
          (Math.abs(x) < 79 && y > -42 && y < 72)
        : Math.abs(x) < 132 && Math.abs(y) < 90;
    }),
  ).map((point) => point.id));
}

export function visibleFriendLabels(
  points: { id: string; latitude: number; longitude: number }[],
  zoom: number,
) {
  const accepted: { x: number; y: number }[] = [];
  const world = 256 * 2 ** zoom;
  return new Set(
    [...points]
      .sort((a, b) => a.id.localeCompare(b.id))
      .filter((point) => {
        const radians =
          (Math.max(-85, Math.min(85, point.latitude)) * Math.PI) / 180;
        const x = ((point.longitude + 180) / 360) * world;
        const y = ((1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2) * world;
        if (
          accepted.some(
            (p) =>
              Math.min(Math.abs(p.x - x), world - Math.abs(p.x - x)) < 94 &&
              Math.abs(p.y - y) < 58,
          )
        )
          return false;
        accepted.push({ x, y });
        return true;
      })
      .map((point) => point.id),
  );
}
/** Identity is independent of access; use only the viewer’s authorized relationships. */
export function markerIdentity(
  data: Data,
  activity: Activity,
  viewerId: string | null,
) {
  if (
    !viewerId ||
    data.viewer_id !== viewerId ||
    !canReadBeaconActivity(data, activity, viewerId)
  )
    return null;
  const host = data.activity_social_links.find(
    (row) => row.activity_id === activity.id,
  );
  if (host?.entity_type === "organization")
    return {
      glyph: "◈",
      label: communityTypeLabel("organization"),
      kind: "community",
    } as const;
  if (host?.entity_type === "space")
    return {
      glyph: "✺",
      label: communityTypeLabel("space"),
      kind: "community",
    } as const;
  if (host?.entity_type === "squad" || activity.audience === "squad")
    return { glyph: "✦", label: "Squad", kind: "social" } as const;
  if (friendIds(data, viewerId).includes(activity.owner_id))
    return { glyph: "♥", label: "Friends", kind: "social" } as const;
  return null;
}

export function mapAvailabilityColors(availability: Record<Availability, { color: string }>) {
  return {
    available: availability.available.color,
    unavailable: availability.unavailable.color,
    "ending-soon": availability.endingSoon.color,
    unknown: availability.unknown.color,
  };
}
