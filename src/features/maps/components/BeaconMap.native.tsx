import { beaconPreviewPadding } from "../tooltipConstants";
import {
  EMPTY_MARKER_STATE,
  publicBeaconMarkerState,
  beaconMarkerColor,
  planningMarkerArtwork,
  planningFaceSize,
  planningDeadlineSoon,
  nextMapPlanStop,
  visibleMapLabels,
  mapAvailabilityColors,
  ownsMapBeacon,
  prepareMapIdentity,
  beaconPulseStyle,
  BEACON_SELECTED_SCALE,
} from "../markerIdentity";
import { beaconMapLook } from "@/src/features/beacons/rewardLooks";
import { mapBeaconTitle } from "@/src/features/discovery/discoveryCardPresentation";
import { isBeaconLive } from "@/src/features/beacons/beaconLive";
import { ClusterArtworkCache } from "../clusterArtwork";
import { nextAvailabilityExpiry } from "@/src/features/beacons/availability";
import { useAvailabilityNow } from "@/src/features/beacons/availabilityClock";
import { useMapBeaconMarkerStates } from "../useMapBeaconMarkerStates";

import {
  nativeMapMode,
  MapPresentationCache,
  presentationOpensExplorer,
  presentationArtworkPoints,
  type NativeMapMode,
  type NativeMapPresentation,
  crowdedBeaconMarkers,
} from "../nativeMapPresentation";
import { MapProjector } from "./MapProjector";
import { PlanningPinFace } from "./PlanningPinFace";
import { clusterProjectionAccent, planningProjectionDimensions } from "../projector";
import { bloomGeometry, mapLabelObstacles } from "../clusterBloom";
import { LivingMapPin } from "./LivingMapMarkers.native";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIsFocused } from "expo-router";
import {
  AppState,
  Text,
  Platform,
  View,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { LocateFixed, MapPin, SlidersHorizontal } from "lucide-react-native";
import MapView, {
  Circle,
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
} from "react-native-maps";
import { locationIsFresh } from "@/src/shared/domain";
import { isValidCoordinate } from "@/src/shared/exploration";
import { useBeacon } from "@/src/shared/store";
import { useTheme } from "@/src/shared/ui";
import { usePreferences } from "@/src/shared/preferences";
import { planPathArrowheads, planningClusterPoints, type MapContextPoint } from "../contextFilters";
import { useDesignTheme } from "@/src/theme";
import { googleMapStyles } from "@/src/theme/map";
import { useNow } from "@/src/shared/useNow";
import { useReducedMotion } from "@/src/shared/design-system";
import type { MapProps } from "@/src/features/maps/components/BeaconMap";
import {
  formatLocationAge,
  markerVisualSize,
  MAP_MAX_ZOOM,
  initialMapPoints,
  mapRegionSpan,
  nativeMapZoom,
  MAX_RENDERED_MAP_FEATURES,
} from "@/src/features/maps/cluster";
import type { ClusterPoint, MapPointGroup } from "@/src/features/maps/cluster";
import {
  BeaconMapPin,
  FriendMapPin,
  NowBeaconHalo,
  BEACON_FACE_TO_TIP,
  useMarkerTracking,
} from "@/src/features/maps/components/BeaconMapMarkers.native";
import { pulseLayerPolicy } from "@/src/features/pulse/pulseLayerPolicy";
import {
  collidePulseBadges,
  pulseHasBeacon,
  type ProjectedPulse,
} from "@/src/features/maps/pulseMapPolicy";
import { providerMapBounds } from "../mapBounds";
import { PulseMapOverlay } from "./PulseMapOverlay";
import type { Category } from "@/src/shared/types";
const fitEdgePadding = { top: 24, right: 24, bottom: 24, left: 24 };
const EMPTY_POINTS = [] as const;
const EMPTY_PRIORITIES = {};
function hasUsableMapViewport(size: { width: number; height: number }) {
  return (
    Number.isFinite(size.width) &&
    Number.isFinite(size.height) &&
    size.width > 0 &&
    size.height > 0
  );
}

function isValidMapZoom(zoom: number) {
  return Number.isFinite(zoom) && zoom >= 0 && zoom <= MAP_MAX_ZOOM;
}

function isValidMapRegion(region: {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}) {
  return (
    isValidCoordinate(region) &&
    Number.isFinite(region.latitudeDelta) &&
    region.latitudeDelta > 0 &&
    Number.isFinite(region.longitudeDelta) &&
    region.longitudeDelta > 0
  );
}

function mapTimeChip(activity: MapProps["activities"][number], now: number) {
  const startsAt = Date.parse(activity.starts_at);
  const endsAt = Date.parse(activity.ends_at);
  if (isBeaconLive(activity, now))
    return `${Math.max(1, Math.ceil((endsAt - now) / 60_000))}m left`;
  if (!Number.isFinite(startsAt)) return "";
  return new Date(startsAt).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

// As with Beacon and friend pins, only ask the native provider to snapshot
// this custom marker during initial layout and when its artwork changes.
const PlanningMapPin = React.memo(function PlanningMapPin({
  point, selected, street, deadlineSoon, frame, beam, disabled, appearanceKey, onPress,
}: {
  point: MapContextPoint;
  selected: boolean;
  street: boolean;
  deadlineSoon: boolean;
  frame?: string;
  beam?: string;
  disabled: boolean;
  appearanceKey: string;
  onPress: (id: string) => void;
}) {
  const kind = point.ideaRecipe ? "idea" : point.planningKind ?? "ping";
  const art = planningMarkerArtwork[kind];
  const faceSize = planningFaceSize(street, selected);
  // Google Maps snapshots custom markers into a bitmap. Swapping between
  // labelled and compact layouts needs a fresh bitmap with the new anchor.
  const width = point.showIdeaName ? 100 : 44;
  const height = point.showIdeaName ? 66 : 48;
  const tracking = useMarkerTracking(JSON.stringify([
    appearanceKey, kind, selected, faceSize, deadlineSoon, frame, beam,
    point.showIdeaName ? point.title : null,
  ]));
  return (
    <Marker
      key={Platform.OS === "android" ? width : undefined}
      style={Platform.OS === "android" ? { width, height } : undefined}
      coordinate={point}
      anchor={{ x: 0.5, y: 16 / height }}
      zIndex={selected ? 900 : 2}
      tracksViewChanges={tracking}
      accessibilityState={{ selected }}
      accessibilityLabel={`${art.label}${point.ideaCity ? " in " + point.ideaCity : ""}: ${point.title}${deadlineSoon ? ", decision deadline soon" : ""}`}
      onPress={(event) => {
        event.stopPropagation();
        if (!disabled) onPress(point.id);
      }}
    >
      <View collapsable={false} style={{ width, height, alignItems: "center", paddingTop: 16 - faceSize / 2 }}>
        <MapProjector kind="planning" color={beam ?? art.color} center={width / 2}
          top={16 + faceSize / 2 - 4} {...planningProjectionDimensions(faceSize)} />
        <PlanningPinFace kind={kind} size={faceSize} frame={frame} selected={selected} deadlineSoon={deadlineSoon} />
        {point.showIdeaName && <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{
          position: "absolute", top: 45, maxWidth: 100, paddingHorizontal: 4, paddingVertical: 2,
          backgroundColor: "#102432ed", color: "#dbfffc", borderRadius: 4, fontSize: 11, fontWeight: "600",
        }}>{point.title}</Text>}
      </View>
    </Marker>
  );
});

export default function BeaconMap({
  contextPoints = EMPTY_POINTS,
  contextPaths = EMPTY_POINTS,
  onContextPoint,
  activities,
  availabilityActivities,
  places,
  locations,
  profiles,
  onActivity,
  onPerson,
  onPick,
  selected,
  selectionIsTemporary = false,
  fullScreen = false,
  hideControls = false,
  controlsTop = 12,
  panelHeight = 0,
  viewportInsets,
  previewHeight,
  focused,
  anchorCoordinate,
  onAnchor,
  onCluster,
  clusterPriorities = EMPTY_PRIORITIES,
  friendsProminent = false,
  onMapTap,
  onViewportChange,
  onCameraCommandSettled,
  onBearingChange,
  explorationTarget,
  onOptions,
  onRecenter,
  controlCommand,
  mapStyle,
  selectedActivityId = null,
  selectedPublicBeaconId = null,
  selectedPlanningPointId,
  selectedPersonId = null,
  focusBackground,
  onLongPress,
  onPlace,
  onGestureChange,
  pulseSummaries = EMPTY_POINTS,
  pulsePlaces = EMPTY_POINTS,
  pulsePopToken,
  pulsePopPlaceKey,
  calm = false,
}: MapProps) {
  const { data: identityData, userId: identityViewer } = useBeacon();
  const { colors, resolvedAppearance } = useTheme();
  const { categories, availability } = useDesignTheme();

  const map = useRef<MapView>(null);
  const gestureActive = useRef(false);
  const moving = useRef(false);
  const focusedRoute = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState == null || AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => setAppActive(state === "active"));
    return () => subscription.remove();
  }, []);
  const cameraSettledCallback = useRef(onCameraCommandSettled);
  useEffect(() => {
    cameraSettledCallback.current = onCameraCommandSettled;
  }, [onCameraCommandSettled]);
  const pendingCameraCommand = useRef<{
    revision: number;
    center: { latitude: number; longitude: number };
    zoom: number;
  } | null>(null);
  useEffect(
    () => () => {
      pendingCameraCommand.current = null;
    },
    [],
  );
  const settledZoom = useRef<number | null>(null);
  const settleCameraCommand = useCallback(async (regionZoom?: number) => {
    const pending = pendingCameraCommand.current;
    if (!pending || !map.current || gestureActive.current) return;
    try {
      const camera = await map.current.getCamera();
      if (pendingCameraCommand.current !== pending || gestureActive.current)
        return;
      if (
        Math.abs(camera.center.latitude - pending.center.latitude) < 0.0001 &&
        Math.abs(
          ((camera.center.longitude - pending.center.longitude + 540) % 360) -
            180,
        ) < 0.0001 &&
        Math.abs(
          (Platform.OS === "ios"
            ? (regionZoom ?? settledZoom.current ?? camera.zoom ?? -100)
            : (camera.zoom ?? regionZoom ?? settledZoom.current ?? -100)) -
            pending.zoom,
        ) < 0.15
      ) {
        pendingCameraCommand.current = null;
        cameraSettledCallback.current?.(pending.revision, Date.now());
      }
    } catch {
      /* A subsequent region completion can retry while the map remains mounted. */
    }
  }, []);
  const anchorRequest = useRef(0);
  const anchorPending = useRef(false);
  const suppressMapPressUntil = useRef(0);
  const [ready, setReady] = useState(false);
  const [pulseProjection, setPulseProjection] = useState<{
    policy: ReturnType<typeof pulseLayerPolicy>;
    badges: ProjectedPulse[];
    halos: ProjectedPulse[];
  } | null>(null);
  const [region, setRegion] = useState({
    latitude: 41.885,
    longitude: -87.642,
    latitudeDelta: 0.045,
    longitudeDelta: 0.045,
  });
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const didInitialFit = useRef(false);
  const appliedTargetRevision = useRef<number | null>(null);
  const appliedControlRevision = useRef<number | null>(null);
  const { height } = useWindowDimensions();
  const { showAvatars } = usePreferences();
  const mapNow = useNow();
  const availabilityNow = useAvailabilityNow(nextAvailabilityExpiry(identityData.viewer_id === identityViewer ? identityData.presence : undefined, mapNow), focusedRoute);
  const now = Math.max(mapNow, availabilityNow);
  const activitiesById = useMemo(
    () => new Map(activities.map((activity) => [activity.id, activity])),
    [activities],
  );
  const profilesById = useMemo(
    () => new Map(profiles.map((profile) => [profile.id, profile])),
    [profiles],
  );
  const authorizedPlaces = useMemo(
    () => places.filter((place) => activitiesById.has(place.activity_id)),
    [activitiesById, places],
  );
  const identityLookup = useMemo(
    () => prepareMapIdentity(identityData, identityViewer),
    [identityData, identityViewer],
  );
  const markerStates = useMapBeaconMarkerStates(
    identityData, activities, contextPoints, identityLookup, now,
  );
  const nextStopId = useMemo(
    () => nextMapPlanStop(contextPoints, markerStates),
    [contextPoints, markerStates],
  );
  const planArrows = useMemo(() => planPathArrowheads(contextPaths), [contextPaths]);
  const reducedMotion = useReducedMotion();
  const categoryColors = useMemo(
    () =>
      Object.fromEntries(
        (Object.keys(categories) as Category[]).map((category) => [
          category,
          categories[category].color,
        ]),
      ) as Record<Category, string>,
    [categories],
  );
  const policy = useMemo(() => {
    if (!ready || !mapSize.width || !mapSize.height || !pulseSummaries.length) return null;
    const bounds = providerMapBounds(
      region.latitude + region.latitudeDelta / 2,
      region.latitude - region.latitudeDelta / 2,
      region.longitude + region.longitudeDelta / 2,
      region.longitude - region.longitudeDelta / 2,
    );
    return pulseLayerPolicy(
      nativeMapZoom(region.longitudeDelta, mapSize.width),
      bounds,
      pulseSummaries,
    );
  }, [ready, region, mapSize, pulseSummaries]);
  useEffect(() => {
    const currentMap = map.current;
    if (!currentMap || !policy || (!policy.badges.length && !policy.halos.length)) return;
    let active = true;
    const project = async (summaries: typeof policy.badges) =>
      Promise.all(
        summaries.map(async (summary) => {
          const point = await currentMap.pointForCoordinate({
            latitude: summary.lat,
            longitude: summary.lng,
          });
          return {
            summary,
            x: point.x,
            y: point.y,
            satellite: pulseHasBeacon(summary, authorizedPlaces),
          };
        }),
      );
    void Promise.all([project(policy.badges), project(policy.halos)])
      .then(([badges, halos]) => {
        if (active) {
          setPulseProjection({
            policy,
            badges: collidePulseBadges(badges, mapSize.width, mapSize.height),
            halos,
          });
        }
      })
      .catch(() => {
        if (active) setPulseProjection(null);
      });
    return () => {
      active = false;
    };
  }, [policy, mapSize, authorizedPlaces]);
  const latestSelectionActions = useRef({ onActivity, onPerson, onContextPoint, contextPoints });
  React.useLayoutEffect(() => {
    latestSelectionActions.current = { onActivity, onPerson, onContextPoint, contextPoints };
  }, [onActivity, onPerson, onContextPoint, contextPoints]);
  const selectContext = useCallback((id: string) => {
    const latest = latestSelectionActions.current;
    const point = latest.contextPoints.find(row => row.id === id);
    if (point) latest.onContextPoint?.(point);
  }, []);
  const selectActivity = useCallback(
    (id: string) => latestSelectionActions.current.onActivity(id),
    [],
  );
  const selectPerson = useCallback(
    (id: string) => latestSelectionActions.current.onPerson(id),
    [],
  );
  const appearanceKey = `${identityViewer}:${resolvedAppearance}:${colors.bg}:${colors.green}`;
  const mapPadding = {
    top: viewportInsets?.top ?? (fullScreen ? controlsTop : 10),
    right: viewportInsets?.right ?? 10,
    bottom: viewportInsets?.bottom ?? panelHeight,
    left: viewportInsets?.left ?? 10,
  };
  if (previewHeight && selectedActivityId && !selectedPersonId) {
    mapPadding.bottom += beaconPreviewPadding(
      mapSize.height - mapPadding.top - mapPadding.bottom,
      previewHeight,
    );
  }
  const pins = useMemo(
    () => [
      ...new Map(
        places
          .filter(
            (p) =>
              p.online_url == null &&
              p.latitude != null &&
              p.longitude != null &&
              isValidCoordinate({
                latitude: p.latitude,
                longitude: p.longitude,
              }) &&
              activitiesById.has(p.activity_id),
          )
          .map((place) => [place.activity_id, place]),
      ).values(),
    ],
    [places, activitiesById],
  );
  const pinnedIds = useMemo(() => new Set(pins.map(place => place.activity_id)), [pins]);
  const contextByActivity = useMemo(() => {
    const byActivity = new Map<string, MapContextPoint>();
    for (const point of contextPoints) {
      if (point.activityId && !byActivity.has(point.activityId)) byActivity.set(point.activityId, point);
    }
    return byActivity;
  }, [contextPoints]);
  const freshLocations = useMemo(
    () =>
      showAvatars
        ? [
            ...new Map(
              locations
                .filter(
                  (location) =>
                    locationIsFresh(location, new Date(now)) &&
                    formatLocationAge(location.updated_at, now) !== null &&
                    location.latitude != null &&
                    location.longitude != null &&
                    isValidCoordinate({
                      latitude: location.latitude,
                      longitude: location.longitude,
                    }) &&
                    profilesById.has(location.owner_id),
                )
                .sort(
                  (a, b) =>
                    Date.parse(a.updated_at ?? "") -
                      Date.parse(b.updated_at ?? "") ||
                    a.id.localeCompare(b.id),
                )
                .map((location) => [location.owner_id, location]),
            ).values(),
          ]
        : [],
    [showAvatars, locations, now, profilesById],
  );
  const points = useMemo(() => [
    ...pins.map((p) => ({ latitude: p.latitude!, longitude: p.longitude! })),
    ...freshLocations.map((p) => ({ latitude: p.latitude!, longitude: p.longitude! })),
  ], [pins, freshLocations]);
  useEffect(() => {
    if (onPick) didInitialFit.current = true;
  }, [onPick]);
  useEffect(() => {
    if (
      !ready ||
      !hasUsableMapViewport(mapSize) ||
      onPick ||
      explorationTarget ||
      controlCommand?.coordinates?.length ||
      didInitialFit.current
    )
      return;
    const next = initialMapPoints(points);
    if (next.length) {
      const currentMap = map.current;
      if (!currentMap) return;
      if (next.every((p) => p.latitude === next[0].latitude && p.longitude === next[0].longitude)) {
        currentMap.animateToRegion({ ...next[0], ...mapRegionSpan(next[0].latitude, 15, mapSize) }, 0);
      } else {
        currentMap.fitToCoordinates([...next], { edgePadding: fitEdgePadding, animated: false });
      }
      didInitialFit.current = true;
    }
  }, [points, ready, mapSize, onPick, explorationTarget, controlCommand]);
  useEffect(() => {
    if (
      !ready ||
      !hasUsableMapViewport(mapSize) ||
      (onPick && controlCommand?.kind !== "focus") ||
      !controlCommand
    )
      return;
    if (appliedControlRevision.current === controlCommand.revision) return;
    const currentMap = map.current;
    if (!currentMap) return;
    pendingCameraCommand.current = null;
    if (controlCommand.kind === "north") {
      // A partial camera update preserves center, zoom and pitch.
      currentMap.animateCamera({ heading: 0 }, { duration: 180 });
      appliedControlRevision.current = controlCommand.revision;
      return;
    }

    if (controlCommand.kind === "focus" && controlCommand.coordinates?.[0]) {
      const zoom = Math.max(
        0,
        Math.min(MAP_MAX_ZOOM, controlCommand.zoom ?? 16),
      );
      if (controlCommand.notifySettled)
        pendingCameraCommand.current = {
          revision: controlCommand.revision,
          center: controlCommand.coordinates[0],
          zoom,
        };
      const duration =
        reducedMotion || controlCommand.animate === false
          ? 0
          : (controlCommand.durationMs ?? 180);
      if (Platform.OS === "ios" && controlCommand.zoom != null) {
        currentMap.animateToRegion(
          {
            ...controlCommand.coordinates[0],
            ...mapRegionSpan(controlCommand.coordinates[0].latitude, zoom, mapSize),
          },
          duration,
        );
      } else
        currentMap.animateCamera(
          { center: controlCommand.coordinates[0], zoom },
          { duration },
        );
      appliedControlRevision.current = controlCommand.revision;
      void settleCameraCommand(); // Also acknowledges no-op and immediate camera moves.
      return;
    }
    if (controlCommand.kind === "restore" && controlCommand.camera) {
      const { center, bounds } = controlCommand.camera;
      currentMap.animateToRegion(
        {
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: bounds.north - bounds.south,
          longitudeDelta: bounds.east - bounds.west,
        },
        reducedMotion || controlCommand.animate === false
          ? 0
          : (controlCommand.durationMs ?? 180),
      );
      appliedControlRevision.current = controlCommand.revision;
      return;
    }
    if (controlCommand.kind === "fit") {
      didInitialFit.current = true;
      const padding = controlCommand.fitPadding ?? 24;
      const visibleCoordinates = controlCommand.coordinates ?? points;
      if (visibleCoordinates.length)
        currentMap.fitToCoordinates(visibleCoordinates, {
          edgePadding: {
            top: mapPadding.top + padding,
            right: mapPadding.right + padding,
            bottom: mapPadding.bottom + padding,
            left: mapPadding.left + padding,
          },
          animated: !controlCommand.coordinates?.length,
        });
      appliedControlRevision.current = controlCommand.revision;
      return;
    }
    if (!isValidMapRegion(region)) return;

    const nextZoom = nativeMapZoom(region.longitudeDelta, mapSize.width) +
      (controlCommand.kind === "zoom-in" ? 1 : -1);
    currentMap.animateToRegion(
      { ...region, ...mapRegionSpan(region.latitude, nextZoom, mapSize) },
      reducedMotion ? 0 : 250,
    );
    appliedControlRevision.current = controlCommand.revision;
  }, [
    settleCameraCommand,
    mapSize.height,
    mapSize.width,
    controlCommand,
    reducedMotion,
    points,
    onPick,
    ready,
    region,
    mapSize,
    mapPadding.top,
    mapPadding.right,
    mapPadding.bottom,
    mapPadding.left,
  ]);
  useEffect(() => {
    if (!explorationTarget) {
      appliedTargetRevision.current = null;
      return;
    }
    if (
      !ready ||
      !hasUsableMapViewport(mapSize) ||
      onPick ||
      !isValidMapZoom(explorationTarget.zoom) ||
      !isValidCoordinate(explorationTarget.center)
    )
      return;
    if (appliedTargetRevision.current === explorationTarget.revision) return;
    const currentMap = map.current;
    if (!currentMap) return;
    currentMap.animateToRegion(
      {
        latitude: explorationTarget.center.latitude,
        longitude: explorationTarget.center.longitude,
        ...mapRegionSpan(explorationTarget.center.latitude, explorationTarget.zoom, mapSize),
      },
      reducedMotion ? 0 : 450,
    );
    appliedTargetRevision.current = explorationTarget.revision;
  }, [ready, onPick, explorationTarget, mapSize, reducedMotion]);
  function recenter() {
    if (onRecenter) onRecenter();
    else if (points.length && hasUsableMapViewport(mapSize))
      map.current?.fitToCoordinates(points, {
        edgePadding: fitEdgePadding,
        animated: true,
      });
  }
  const anchorLat = anchorCoordinate?.latitude ?? focused?.latitude;
  const anchorLng = anchorCoordinate?.longitude ?? focused?.longitude;
  // Never queue every gesture tick over the bridge. Settling the camera or
  // switching previews always gets a final projection, even if a pan is in flight.
  const updateAnchor = useCallback(async (duringPan = false) => {
    if (duringPan && anchorPending.current) return;
    const request = ++anchorRequest.current;
    if (!onAnchor || anchorLat == null || anchorLng == null || !hasUsableMapViewport(mapSize)) {
      anchorPending.current = false;
      onAnchor?.(null);
      return;
    }
    anchorPending.current = true;
    try {
      const point = await map.current?.pointForCoordinate({
        latitude: anchorLat,
        longitude: anchorLng,
      });
      if (point && anchorRequest.current === request) onAnchor(point);
    } catch {
      if (anchorRequest.current === request) onAnchor(null);
    } finally {
      if (anchorRequest.current === request) anchorPending.current = false;
    }
  }, [anchorLat, anchorLng, mapSize, onAnchor]);
  const cancelAnchor = useCallback(() => {
    anchorRequest.current++;
    anchorPending.current = false;
  }, []);
  useEffect(() => {
    if (ready) void updateAnchor();
    return cancelAnchor;
  }, [ready, updateAnchor, cancelAnchor]);
  const first = (selected && isValidCoordinate(selected) ? selected : null) ??
    pins[0] ?? { latitude: 41.885, longitude: -87.642 };
  const initialTargetIsValid =
    explorationTarget != null &&
    isValidCoordinate(explorationTarget.center) &&
    isValidMapZoom(explorationTarget.zoom);
  const mapPoints = useMemo(
    () => [
      ...planningClusterPoints(contextPoints),
      ...contextPoints
        .filter((point) => point.publicBeaconId)
        .map((point) => ({
          id: `beacon:${point.publicBeaconId}`,
          kind: "beacon" as const,
          latitude: point.latitude,
          longitude: point.longitude,
          category: point.category,
          mapIcon: point.mapIcon,
        })),
      ...pins.map((place) => ({
        id: `beacon:${place.activity_id}`,
        kind: "beacon" as const,
        latitude: place.latitude!,
        longitude: place.longitude!,
        category: activitiesById.get(place.activity_id)?.category,
      })),
      ...freshLocations.map((location) => ({
        id: `person:${location.owner_id}`,
        kind: "person" as const,
        latitude: location.latitude!,
        longitude: location.longitude!,
      })),
    ],
    [contextPoints, pins, activitiesById, freshLocations],
  );
  const zoom = nativeMapZoom(region.longitudeDelta, mapSize.width);
  const [presentationMode, setPresentationMode] =
    useState<NativeMapMode>("swarm");
  const ownedIds = useMemo(
    () =>
      new Set(
        activities
          .filter((activity) =>
            ownsMapBeacon(identityData, activity, identityViewer),
          )
          .map((activity) => `beacon:${activity.id}`),
      ),
    [activities, identityData, identityViewer],
  );
  const reservedFeatures =
    contextPaths.length + contextPoints.filter((point) => !point.threadId || point.activityId).length + Number(!!selected);
  const [presentationCache] = useState(() => new MapPresentationCache());
  const presentations = useMemo(
    () =>
      presentationCache.select(
        mapPoints,
        {
          centerLatitude: region.latitude,
          centerLongitude: region.longitude,
          zoom,
          width: mapSize.width,
          height: mapSize.height,
        },
        presentationMode,
        selectedPlanningPointId ? { ...clusterPriorities, [selectedPlanningPointId]: { tier: -3 } } : clusterPriorities,
        ownedIds,
        Math.max(10, MAX_RENDERED_MAP_FEATURES - reservedFeatures),
        friendsProminent,
      ),
    [
      presentationCache,
      mapPoints,
      region,
      zoom,
      mapSize,
      presentationMode,
      clusterPriorities,
      selectedPlanningPointId,
      ownedIds,
      reservedFeatures,
      friendsProminent,
    ],
  );
  const crowdedBadges = useMemo(() => crowdedBeaconMarkers(presentations, zoom, () =>
    markerVisualSize("beacon", presentationMode === "stack" ? "close" : "medium")
  ), [presentations, zoom, presentationMode]);
  const [artworkCache] = useState(() => new ClusterArtworkCache());
  const memberModels = useMemo(
    () =>
      artworkCache.build(
        presentations.flatMap(presentationArtworkPoints),
        activities,
        profiles,
        freshLocations,
        availabilityActivities ?? activities,
        identityData,
        identityViewer,
        now,
        identityLookup,
        availabilityNow,
        markerStates,
      ),
    [
      artworkCache,
      presentations,
      activities,
      profiles,
      freshLocations,
      availabilityActivities,
      identityData,
      identityViewer,
      identityLookup,
      availabilityNow,
      markerStates,
      now,
    ],
  );
  const availabilityColors = useMemo(
    () => mapAvailabilityColors(availability),
    [availability],
  );
  const clusterAppearanceKey = useMemo(
    () => `${appearanceKey}:${JSON.stringify(categoryColors)}:${JSON.stringify(availabilityColors)}`,
    [appearanceKey, categoryColors, availabilityColors],
  );
  // A moving preview changes screen coordinates without changing map content.
  // Reuse the last settled collision layout and marker artwork during those frames.
  const { nativeFeatureCount, markerLabels, renderedSingletonIds } = useMemo(() => {
    const singletons = new Set<string>();
    const renderedSingletonIds = new Set<string>();
    let nativeFeatureCount = 0;
    for (const item of presentations) {
      nativeFeatureCount += item.featureCost;
      if (item.group.members.length !== 1) continue;
      const point = item.group.members[0];
      singletons.add(point.id);
      if (item.mode === "stack" || (item.mode === "swarm" && point.kind === "planning"))
        renderedSingletonIds.add(point.id);
    }
    const markerLabels = visibleMapLabels(
      mapPoints, singletons, zoom,
      (id) => {
        if (id === `beacon:${selectedActivityId}` || id === `beacon:${selectedPublicBeaconId}` ||
            id === `person:${selectedPersonId}`) return 0;
        const state = markerStates.get(id.slice(7));
        if (state?.owned || state?.joined) return 1;
        return id.startsWith("person:") || state?.friendHosted ? 2 : 3;
      },
      mapLabelObstacles(presentations),
      presentationMode,
    );
    for (const id of markerLabels) renderedSingletonIds.add(id);
    return { nativeFeatureCount, markerLabels, renderedSingletonIds };
  }, [presentations, mapPoints, zoom, selectedActivityId, selectedPublicBeaconId,
    selectedPersonId, markerStates, presentationMode]);
  const clusterPins = useMemo(() => presentations
    .filter(item => item.group.members.length !== 1 || !renderedSingletonIds.has(item.group.members[0].id))
    .map(presentation => ({
      presentation,
      members: presentationArtworkPoints(presentation)
        .map(point => memberModels.get(point.id))
        .filter((model): model is NonNullable<typeof model> => !!model),
      accent: presentationOpensExplorer(presentation) && bloomGeometry(presentation).projector
        ? clusterProjectionAccent(presentation.beacons.map(point =>
            beaconMarkerColor(markerStates.get(point.id.slice(7)))), presentation.planning.length)
        : undefined,
    })), [presentations, renderedSingletonIds, memberModels, markerStates]);
  const lightingTier = { stack: "close", swarm: "medium", atmosphere: "far", micro: "micro" } as const;
  const [cameraMoving, setCameraMoving] = useState(false);
  function selectStackMember(member: ClusterPoint) {
    if (onPick) return;
    if (member.kind === "beacon") {
      const context = contextPoints.find(
        (point) => point.publicBeaconId === member.id.slice(7),
      );
      if (
        context &&
        !activitiesById.has(member.id.slice(7))
      )
        onContextPoint?.(context);
      else selectActivity(member.id.slice(7));
    } else if (member.kind === "planning") {
      const point = contextPoints.find((row) => row.id === member.id);
      if (point) onContextPoint?.(point);
    } else selectPerson(member.id.slice(7));
  }
  async function pressPresentation(presentation: NativeMapPresentation) {
    if (onPick) return;
    if (presentationOpensExplorer(presentation)) {
      void pressCluster(
        presentation.group,
        false,
        presentation.forceExplorer || (!presentation.beacons.length && !presentation.planning.length)
          ? "Friends"
          : undefined,
      );
      return;
    }
    const member = presentation.group.members[0];
    if (member) selectStackMember(member);
  }
  const availableHaloSlots = Math.max(
    0,
    MAX_RENDERED_MAP_FEATURES - nativeFeatureCount - reservedFeatures,
  );
  const liveHaloPins = useMemo(() => {
    const haloCandidates = new Map<string, { latitude: number; longitude: number; category: Category }>();
    for (const place of presentationMode === "stack" ? pins : []) {
      const id = place.activity_id;
      if (!renderedSingletonIds.has(`beacon:${id}`) || !markerStates.get(id)?.live ||
          (selectedActivityId && selectedActivityId !== id) ||
          (contextByActivity.size && !contextByActivity.has(id))) continue;
      const activity = activitiesById.get(id);
      if (activity) haloCandidates.set(id, {
        latitude: place.latitude!, longitude: place.longitude!, category: activity.category,
      });
    }
    for (const point of contextPoints) {
      if (point.stopNumber && point.activityId && markerStates.get(point.activityId)?.live)
        haloCandidates.set(point.activityId, {
          latitude: point.latitude, longitude: point.longitude, category: point.category ?? "Other",
        });
    }
    return [...haloCandidates]
      .sort(([left], [right]) =>
        Number(right === selectedActivityId) - Number(left === selectedActivityId) ||
        Number(markerStates.get(right)?.participatingLive) - Number(markerStates.get(left)?.participatingLive) ||
        left.localeCompare(right))
      .slice(0, Math.min(3, availableHaloSlots));
  }, [contextByActivity, contextPoints, presentationMode, pins, renderedSingletonIds, markerStates,
    selectedActivityId, activitiesById, availableHaloSlots]);
  const haloRevision = JSON.stringify([
    identityViewer,
    zoom,
    region,
    mapSize,
    selectedActivityId,
    liveHaloPins,
  ]);
  const [haloProjection, setHaloProjection] = useState<{
    revision: string;
    centers: Record<string, { latitude: number; longitude: number }>;
  }>({ revision: "", centers: {} });
  useEffect(() => {
    if (!ready || cameraMoving || !map.current || !liveHaloPins.length) return;
    let active = true;
    const view = map.current;
    void Promise.all(
      liveHaloPins.map(async ([id, { latitude, longitude }]) => {
          const coordinate = { latitude, longitude };
          const point = await view.pointForCoordinate(coordinate);
          const scale = selectedActivityId === id ? BEACON_SELECTED_SCALE : 1;
          const center = await view.coordinateForPoint({
            x: point.x,
            y: point.y - BEACON_FACE_TO_TIP * scale,
          });
          return [id, center] as const;
        }),
    )
      .then((entries) => {
        if (active)
          setHaloProjection({
            revision: haloRevision,
            centers: Object.fromEntries(entries),
          });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // The revision contains the eligible set, coordinates and settled camera, not the clock tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [haloRevision, cameraMoving, ready]);
  async function pressCluster(
    group: MapPointGroup,
    areaSummary = false,
    section?: "Beacons" | "Friends",
  ) {
    const currentMap = map.current;
    if (!currentMap) return;
    if (areaSummary) return;
    try {
      const anchor = await currentMap.pointForCoordinate({
        latitude: group.latitude,
        longitude: group.longitude,
      });
      onCluster?.(group, anchor ?? null, section);
    } catch {
      onCluster?.(group, null, section);
    }
  }
  const clusterActions = useRef({ pressPresentation, selectStackMember });
  useEffect(() => {
    clusterActions.current = { pressPresentation, selectStackMember };
  });
  const handlePresentation = useCallback((item: NativeMapPresentation) => {
    void clusterActions.current.pressPresentation(item);
  }, []);
  const handleMember = useCallback(
    (point: ClusterPoint) => clusterActions.current.selectStackMember(point),
    [],
  );
  return (
    <View
      onLayout={({ nativeEvent: { layout: { width, height } } }) =>
        setMapSize(size => size.width === width && size.height === height ? size : { width, height })
      }
      style={{
        backgroundColor: colors.bg,
        height: fullScreen
          ? "100%"
          : onPick
            ? 260
            : Math.max(220, Math.min(400, height * 0.44)),
        width: "100%",
        borderRadius: fullScreen ? 0 : 24,
        overflow: "hidden",
      }}
    >
      {/* Android Fabric can apply mapPadding before GoogleMap is initialized. */}
      <MapView
        ref={map}
        onMapReady={() => setReady(true)}
        onRegionChangeComplete={(nextRegion, details) => {
          if (!isValidMapRegion(nextRegion)) return;
          if (moving.current) {
            moving.current = false;
            setCameraMoving(false);
          }
          setRegion(previous =>
            previous.latitude === nextRegion.latitude && previous.longitude === nextRegion.longitude &&
            previous.latitudeDelta === nextRegion.latitudeDelta && previous.longitudeDelta === nextRegion.longitudeDelta
              ? previous : nextRegion,
          );
          setPresentationMode((previous) =>
            nativeMapMode(
              nativeMapZoom(nextRegion.longitudeDelta, mapSize.width),
              previous,
            ),
          );
          if (onBearingChange)
            void map.current
              ?.getCamera()
              .then((camera) => onBearingChange(camera.heading))
              .catch(() => {});
          if (hasUsableMapViewport(mapSize))
            onViewportChange?.(
              {
                center: {
                  latitude: nextRegion.latitude,
                  longitude: nextRegion.longitude,
                },
                zoom: nativeMapZoom(nextRegion.longitudeDelta, mapSize.width),
                bounds: providerMapBounds(
                  nextRegion.latitude + nextRegion.latitudeDelta / 2,
                  nextRegion.latitude - nextRegion.latitudeDelta / 2,
                  nextRegion.longitude + nextRegion.longitudeDelta / 2,
                  nextRegion.longitude - nextRegion.longitudeDelta / 2,
                ),
              },
              details?.isGesture ?? gestureActive.current,
            );
          gestureActive.current = false;
          settledZoom.current = nativeMapZoom(
            nextRegion.longitudeDelta,
            mapSize.width,
          );
          void settleCameraCommand(settledZoom.current);
          onGestureChange?.(false);
          if (anchorLat != null && anchorLng != null) void updateAnchor();
        }}
        onPanDrag={() => {
          if (gestureActive.current) return;
          pendingCameraCommand.current = null;
          gestureActive.current = true;
          onGestureChange?.(true);
        }}
        onRegionChange={(_, details) => {
          if (!moving.current) {
            moving.current = true;
            setCameraMoving(true);
          }
          if (details?.isGesture && !gestureActive.current) {
            pendingCameraCommand.current = null;
            gestureActive.current = true;
            onGestureChange?.(true);
          }
          if (anchorLat != null && anchorLng != null) void updateAnchor(true);
        }}
        userInterfaceStyle={resolvedAppearance}
        customMapStyle={
          Platform.OS === "android" && mapStyle !== "satellite"
            ? googleMapStyles(resolvedAppearance)
            : []
        }
        mapType={
          mapStyle === "satellite"
            ? "satellite"
            : Platform.OS === "ios"
              ? "mutedStandard"
              : "standard"
        }
        maxZoomLevel={MAP_MAX_ZOOM}
        {...(ready ? { mapPadding } : {})}
        legalLabelInsets={fullScreen && Platform.OS === "ios"
          ? { top: 0, left: 8, bottom: viewportInsets?.bottom ?? 0, right: 0 }
          : undefined}
        showsScale
        rotateEnabled
        pitchEnabled
        toolbarEnabled={false}
        moveOnMarkerPress={false}
        showsCompass={!hideControls}
        accessibilityLabel={
          onPick
            ? "Tap the map to select a meeting place"
            : "Shared activity places and temporary friend locations"
        }
        style={{ flex: 1, backgroundColor: colors.bg }}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
        initialRegion={{
          latitude: initialTargetIsValid
            ? explorationTarget.center.latitude
            : first.latitude!,
          longitude: initialTargetIsValid
            ? explorationTarget.center.longitude
            : first.longitude!,
          ...(initialTargetIsValid && hasUsableMapViewport(mapSize)
            ? mapRegionSpan(explorationTarget.center.latitude, explorationTarget.zoom, mapSize)
            : fullScreen && !identityViewer && !onPick && !selected && !pins.length
              ? { latitudeDelta: 1.2, longitudeDelta: 1.2 }
              : { latitudeDelta: 0.045, longitudeDelta: 0.045 }),
        }}
        onTouchStart={() => {
          suppressMapPressUntil.current = 0;
        }}
        onPress={(event) => {
          if (
            (!onPick && event.nativeEvent.action === "marker-press") ||
            Date.now() < suppressMapPressUntil.current
          )
            return;
          if (onPick) {
            onPick(
              event.nativeEvent.coordinate.latitude,
              event.nativeEvent.coordinate.longitude,
            );
          } else {
            onMapTap?.();
          }
        }}
        onLongPress={(event) => {
          didInitialFit.current = true;
          if (!onPick) {
            suppressMapPressUntil.current = Date.now() + 500;
            onLongPress?.({
              coordinate: event.nativeEvent.coordinate,
              point: event.nativeEvent.position,
            });
          }
        }}
        onPoiClick={(event) => {
          if (!onPick) {
            suppressMapPressUntil.current = Date.now() + 250;
            const value = event.nativeEvent;
            onPlace?.(
              {
                placeKey: value.placeId,
                name: value.name,
                lat: value.coordinate.latitude,
                lng: value.coordinate.longitude,
                category: "unknown",
              },
              value.position,
            );
          }
        }}
        showsUserLocation={false}
      >
        {contextPaths.map((coordinates, index) => (
          <Polyline
            key={`context-path:${index}`}
            coordinates={[...coordinates]}
            strokeColor={colors.green + "99"}
            strokeWidth={3}
            lineDashPattern={[6, 5]}
            zIndex={0}
          />
        ))}
        {planArrows.map(({ coordinates, category }, index) => (
          <Polyline
            key={`plan-direction:${index}`}
            coordinates={coordinates}
            strokeColor={category ? categoryColors[category] : colors.green}
            strokeWidth={2.5}
            zIndex={1}
          />
        ))}
        {contextPoints
          .filter(
            (point) =>
              (!point.publicBeaconId ||
                (renderedSingletonIds.has(`beacon:${point.publicBeaconId}`) &&
                  !pinnedIds.has(point.publicBeaconId))) &&
              (!!point.stopNumber ||
                !point.activityId ||
                renderedSingletonIds.has(`beacon:${point.activityId}`)),
          )
          .map((point) => {
            if (point.stopNumber) {
              const category = point.category ?? "Other";
              return (
                <BeaconMapPin
                  key={point.id}
                  id={point.id}
                  title={point.title}
                  coordinate={point}
                  category={category}
                  categoryColor={categoryColors[category]}
                  icon={point.mapIcon}
                  stopNumber={point.stopNumber}
                  streetTime={point.id === nextStopId && presentationMode === "stack" ? "Next stop" : undefined}
                  showProjection={presentationMode === "stack"}
                  lightingTier={lightingTier[presentationMode]}
                  compactProjection={presentationMode === "swarm" || presentationMode === "atmosphere"}
                  selected={selectedActivityId === point.activityId}
                  dimmed={false}
                  appearanceKey={appearanceKey}
                  markerState={(point.activityId && markerStates.get(point.activityId)) || EMPTY_MARKER_STATE}
                  disabled={!!onPick}
                  onPress={selectContext}
                />
              );
            }
            if (point.publicBeaconId) {
              const category = point.category ?? "Other";
              return (
                <BeaconMapPin
                  key={point.id}
                  id={point.id}
                  title={point.title}
                  coordinate={point}
                  category={category}
                  categoryColor={categoryColors[category]}
                  icon={point.mapIcon}
                  publicMarker
                  badgeCrowded={crowdedBadges.has(`beacon:${point.publicBeaconId}`)}
                  showProjection={presentationMode === "stack"}
                  compactProjection={presentationMode === "swarm" || presentationMode === "atmosphere"}
                  lightingTier={lightingTier[presentationMode]}
                  selected={selectedPublicBeaconId === point.publicBeaconId}
                  beaconName={!onPick && markerLabels.has(`beacon:${point.publicBeaconId}`) ? point.title : undefined}
                  dimmed={false}
                  appearanceKey={appearanceKey}
                  markerState={publicBeaconMarkerState(point.publicSummary, now)}
                  disabled={!!onPick}
                  onPress={selectContext}
                />
              );
            }
            if (!point.ideaRecipe && !point.activityId && !renderedSingletonIds.has(point.id)) return null;
            const cosmetic = beaconMapLook(point.threadId ? identityData.equipped_looks?.[point.threadId] : undefined);
            return point.activityId ? (
              <Circle
                key={`context:${point.id}`}
                center={point}
                radius={16}
                strokeColor={colors.green}
                strokeWidth={2}
                fillColor={colors.green + "18"}
                zIndex={1}
              />
            ) : (
              <PlanningMapPin
                key={point.id}
                point={point}
                frame={cosmetic.frame}
                beam={cosmetic.beam}
                selected={selectedPlanningPointId === point.id}
                street={presentationMode === "stack"}
                deadlineSoon={planningDeadlineSoon(point.planningDeadline, now)}
                appearanceKey={appearanceKey}
                disabled={!!onPick}
                onPress={selectContext}
              />
            );
          })}
        {haloProjection.revision === haloRevision && liveHaloPins.map(([id, { category }]) => {
            const center = haloProjection.centers[id];
            if (!center) return null;
            const selectedPin = selectedActivityId === id;
            return (
              <NowBeaconHalo
                key={`now-halo:${id}`}
                coordinate={center}
                zoom={zoom}
                selected={selectedPin}
                paused={cameraMoving || !!onPick || !focusedRoute || !appActive}
                {...beaconPulseStyle(markerStates.get(id), selectedPin, categoryColors[category])}
              />
            );
          })}
        {clusterPins.map(({ presentation, members, accent }) => (
          <LivingMapPin
            key={presentation.group.id}
            presentation={presentation}
            projectorAccent={accent}
            members={members}
            categoryColors={categoryColors}
            availabilityColors={availabilityColors}
            appearanceKey={clusterAppearanceKey}
            equippedLooks={identityData.equipped_looks}
            onPress={handlePresentation}
            onMember={handleMember}
          />
        ))}
        {pins
          .filter((place) =>
            renderedSingletonIds.has(`beacon:${place.activity_id}`),
          )
          .map((place) => {
            const activity = activitiesById.get(place.activity_id);
            if (!activity) return null;
            const selectedPin = selectedActivityId === activity.id;
            const context = contextByActivity.get(activity.id);
            const streetTime = context
              ? context.suggestion
                ? "Suggestion"
                : "In focus"
              : presentationMode === "stack" && markerLabels.has(`beacon:${activity.id}`)
                ? mapTimeChip(activity, now)
                : undefined;
            return (
              <BeaconMapPin
                key={`beacon:${activity.id}`}
                id={activity.id}
                title={activity.title}
                coordinate={{
                  latitude: place.latitude!,
                  longitude: place.longitude!,
                }}
                markerState={markerStates.get(activity.id)!}
                decisionKind={context?.planningKind === "vote" || context?.planningKind === "draw" ? context.planningKind : undefined}
                publicMarker={identityLookup.publicIds.has(activity.id)}
                badgeCrowded={crowdedBadges.has(`beacon:${activity.id}`)}
                category={activity.category}
                icon={zoom >= 14 || selectedPin ? activity.map_icon : undefined}
                categoryColor={categoryColors[activity.category]}
                cosmetic={beaconMapLook(identityData.equipped_looks?.[activity.id])}
                selected={selectedPin}
                dimmed={false}
                showProjection={presentationMode === "stack"}
                lightingTier={lightingTier[presentationMode]}
                compactProjection={presentationMode === "swarm" || presentationMode === "atmosphere"}
                streetTime={streetTime}
                beaconName={!onPick && (!context || selectedPin) && markerLabels.has(`beacon:${activity.id}`)
                  ? mapBeaconTitle(activity.title, !!activity.plan_id, activity.plan_step_index).title.trim()
                  : undefined}
                appearanceKey={appearanceKey}
                disabled={!!onPick}
                onPress={selectActivity}
              />
            );
          })}
        {!onPick && presentationMode !== "micro" && presentations.length < 70 && focusBackground?.slice(0, Math.max(0, MAX_RENDERED_MAP_FEATURES - nativeFeatureCount - reservedFeatures - liveHaloPins.length)).map((point) => (
          <Marker key={point.id} coordinate={point} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} zIndex={-1}>
            <View pointerEvents="none" accessibilityElementsHidden style={{ width: point.kind === "person" ? 8 : 10, height: point.kind === "person" ? 8 : 10, borderRadius: 5, backgroundColor: "#A4A0B4", opacity: 0.28 }} />
          </Marker>
        ))}
        {freshLocations
          .filter((location) =>
            renderedSingletonIds.has(`person:${location.owner_id}`),
          )
          .map((location) => {
            const profile = profilesById.get(location.owner_id);
            if (!profile) return null;
            const model = memberModels.get(`person:${profile.id}`);
            const ownerAvailability = model?.availability ?? "unknown";
            const ageLabel =
              formatLocationAge(location.updated_at, now) ?? "now";
            return (
              <FriendMapPin
                key={`person:${location.owner_id}`}
                location={location}
                profile={profile}
                availabilityColor={model?.relationshipColor ?? "#94A3B8"}
                availabilityLabel={ownerAvailability.replace("-", " ")}
                availabilityDetail={model?.availabilityDetail}
                personBadges={model?.personBadges}
                selected={selectedPersonId === profile.id}
                street={presentationMode === "stack"}
                showLabel={markerLabels.has(`person:${profile.id}`)}
                ageLabel={ageLabel}
                appearanceKey={appearanceKey}
                onPress={selectPerson}
              />
            );
          })}
        {selected && isValidCoordinate(selected) && (
          <Marker
            coordinate={selected}
            draggable={!!onPick}
            onDragEnd={
              onPick
                ? (event) =>
                    onPick(
                      event.nativeEvent.coordinate.latitude,
                      event.nativeEvent.coordinate.longitude,
                    )
                : undefined
            }
            accessibilityLabel={
              selectionIsTemporary
                ? "Selected map location"
                : "Selected meeting place"
            }
            anchor={selectionIsTemporary ? { x: 0.5, y: 1 } : undefined}
            onPress={
              selectionIsTemporary
                ? (event) => event.stopPropagation()
                : undefined
            }
            tracksViewChanges={selectionIsTemporary}
          >
            {selectionIsTemporary ? (
              <View
                testID="map-temporary-pin"
                pointerEvents="none"
                style={{ width: 32, height: 34, alignItems: "center" }}
              >
                <MapPin size={30} color={colors.green} fill={colors.white} />
              </View>
            ) : null}
          </Marker>
        )}
      </MapView>
      {pulseProjection && pulseProjection.policy === policy && (
        <PulseMapOverlay
          points={pulseProjection.badges}
          halos={pulseProjection.halos}
          places={pulsePlaces}
          onPlace={onPlace}
          popToken={pulsePopToken}
          popPlaceKey={pulsePopPlaceKey}
          calm={calm}
        />
      )}
      {!onPick && !hideControls && (
        <View
          style={{ position: "absolute", top: controlsTop, right: 16, gap: 8 }}
        >
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Map options"
              onPress={onOptions}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: colors.white,
                alignItems: "center",
                justifyContent: "center",
                elevation: 3,
                borderWidth: 1,
                borderColor: colors.line,
              }}
            >
              <SlidersHorizontal size={20} color={colors.ink} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Recenter map"
              onPress={recenter}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: colors.white,
                alignItems: "center",
                justifyContent: "center",
                elevation: 3,
                borderWidth: 1,
                borderColor: colors.line,
              }}
            >
              <LocateFixed size={20} color={colors.ink} />
            </Pressable>
          </>
        </View>
      )}
    </View>
  );
}
