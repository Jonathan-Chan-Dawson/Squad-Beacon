import { MapIdeaPreview } from "../BeaconIdeas";
import { generateIdeas, restoreIdeas, ideaFocusZoom, nextIdea } from "../ideaCatalog";
import { recordRewardDiscovery } from "@/src/features/beacons/rewardLooks";
import { SurprisePreviewActions } from "../SurprisePreviewActions";
import {
  selectedBeaconCategories,
  clearQuickDiscoveryFilters,
  resetDiscoveryFilters,
  wantsHappeningNow,
} from "@/src/shared/explorationFilters";
import {
  prepareDiscoveryFriends,
  discoveryFriendScopeLabel,
} from "../discoveryFriends";
import {
  surpriseCandidates,
  SurpriseCycle,
  type SurpriseCandidate,
} from "../surpriseDiscovery";
import { BeaconCommunitiesProvider } from "@/src/features/discovery/BeaconCommunityRow";
import { useBeaconCommunities } from "@/src/features/discovery/useBeaconCommunities";
import { finishCreationLocationPick } from "@/src/features/beacons/socialPlanningSession";
import { WorldwidePlaceSearch } from "../WorldwidePlaceSearch";
import { MyBeaconsSheet } from "../MyBeaconsSheet";
import { selectMyMapBeacons } from "../myBeacons";
import { discoveryActivities } from "@/src/features/beacons/discoverySelectors";
import { mapTooltip } from "../tooltipConstants";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Keyboard,
  Animated,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
  usePathname,
} from "expo-router";
import { randomUUID } from "expo-crypto";
import * as Location from "expo-location";
import * as Network from "expo-network";
import {
  Compass,
  Navigation,
  Radio,
  Sun,
  Moon,
  Cloud,
  CloudFog,
  CloudRain,
  CloudLightning,
  Lightbulb,
  Snowflake,
  Layers,
  Globe2,
  LocateFixed,
  MapPin,
  MapPinPlus,
  Search,
  Maximize,
  Settings2,
  X,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BeaconMap, {
  type MapControlCommand,
  type MapStyle,
} from "@/src/features/maps/components/BeaconMap";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { activeAvailability, nextAvailabilityExpiry } from "@/src/features/beacons/availability";
import { useAvailabilityNow } from "@/src/features/beacons/availabilityClock";
import { matchesSearch } from "@/src/shared/search";
import {
  canReadBeaconActivity,
  canUseBeaconModules,
} from "@/src/features/beacons/beaconModules";
import { creationHandoffParams } from "@/src/features/beacons/createHandoff";
import {
  Button,
  Field,
  IconButton,
  Sheet,
  Txt,
  useTheme,
} from "@/src/shared/ui";
import { usePreferences } from "@/src/shared/preferences";
import { friendIds, locationIsFresh } from "@/src/shared/domain";
import { canViewProfile } from "@/src/features/profile/privacy";
import { followedBeaconIds } from "@/src/features/discovery/beaconTopics";
import { publicMapBeacons } from "../publicMapDiscovery";
import { usePublicBeacons } from "@/src/features/discovery/usePublicBeacons";
import { requestSignIn } from "@/src/features/auth/navigation";
import { PublicBeaconPreview } from "@/src/features/discovery/PublicBeaconPreview";
import { rankPublicBeaconSummaries } from "@/src/features/discovery/domain";
import { discoverBeacons, personDiscoveryReason } from "../discoveryRanking";
import type { SocialDirectorySummary } from "@/src/features/social/types";
import { performDirectoryAction } from "@/src/features/social/directoryActions";
import { SocialDirectorySummaryPreview } from "@/src/features/people/components/SocialDirectorySummaryCard";
import { deriveMapPointPriorities } from "@/src/features/maps/relevance";
import {
  explorationAreaTarget,
  coordinateInBounds,
  matchesExplorationArea,
  type MapViewport,
  type ExplorationArea,
  type Coordinate,
  useExploration,
  isValidCoordinate,
} from "@/src/shared/exploration";
import type { ActivityPlace, Category, Profile } from "@/src/shared/types";
import type { WorldwidePlace } from "@/src/features/maps/placeSearch";
import { canViewBeaconMeetingDetails, selectFreshVisiblePersonLocation } from "@/src/features/people/previews/personPreview";
import {
  MapExplorationHeader,
  type ActiveMapFilterChip,
  type MapQuickFilter,
  type DiscoveryMenu,
} from "@/src/features/maps/MapExplorationHeader";
import {
  AdvancedMapFilters,
  type MapAudienceChoice,
} from "@/src/features/maps/AdvancedMapFilters";
import {
  matchesBeaconFilters,
  canReadBeaconMeetingDetails,
} from "@/src/features/maps/filtering";
import { MapPersonPreview } from "@/src/features/maps/MapPersonPreview";
import { MapNearbyPanel } from "@/src/features/maps/MapNearbyPanel";
import { MapCallout } from "@/src/features/maps/MapCallout";
import { BeaconOverviewSheet } from "@/src/features/maps/BeaconOverviewSheet";
import {
  beaconHasSquadParticipant,
  clusterPeople,
  showBeaconOnMap,
  withinMapBeaconWindow,
} from "@/src/features/maps/mapDiscovery";
import type { MapBeaconFeature } from "@/src/features/maps/mapBeaconFeatures";
import { SquadProfilePreview } from "@/src/features/people/previews/SquadProfilePreview";
import { canOpenSquadProfile } from "@/src/features/people/squadProfile";
import { SpaceProfilePreview } from "@/src/features/spaces/SpaceProfilePreview";
import { activeOrganizationRole } from "@/src/features/organizations/domain";
import { uiHaptics, useReducedMotion } from "@/src/shared/design-system";
import { GlassLayer } from "@/src/shared/NavigationGlass";
import { tabBarClearance, tokens } from "@/src/theme";
import { MapSearchOverlay } from "@/src/features/maps/MapSearchOverlay";
import { SonarSharingIndicator } from "@/src/features/maps/SonarSharingIndicator";
import {
  getRecentMapSearchQueries,
  rememberMapSearchQuery,
} from "@/src/features/maps/sessionHelpers";
import {
  mapAdvancedFilterCount,
  matchesSelectedCategories,
} from "@/src/features/maps/mapUIselectors";
import { MapTooltip } from "@/src/features/maps/MapTooltip";
import { MapTooltipClose } from "@/src/features/maps/MapTooltipShell";
import { MapPlanFocusBar } from "@/src/features/maps/MapPlanFocusBar";
import { physicalDirectionsUrl } from "@/src/features/maps/directions";
import { pulseCopy } from "@/src/features/pulse/copy/pulse";
import { usePulse } from "@/src/features/pulse/usePulse";
import type { PulsePlace, PulseAnswers } from "@/src/features/pulse/types";
import { PulsePlacePreview } from "@/src/features/pulse/components/PulsePlacePreview";
import { AddLiveUpdateSheet } from "@/src/features/pulse/components/AddLiveUpdateSheet";
import {
  areaPulsePlace,
  savedPulsePlace,
  nearPulsePlace,
} from "@/src/features/maps/pulseMapPolicy";
import { classifyPlaceCategory } from "@/src/features/maps/placeCategories";
import { MapControlPopover, MapNavigationRow } from "../MapControlPopover";
import { useMapWeather, weatherCondition } from "../mapWeather";
import { MapOptions, MapStyleControls } from "@/src/features/maps/MapOptions";
import { MapPlaceActions } from "@/src/features/maps/MapPlaceActions";
import { MapPlanningPreview } from "../MapPlanningPreview";
import { PlanningModeMenu, type planningCreationModes } from "@/src/features/planning/PlanningKindSelector";
import { PlanningChoicesButton } from "@/src/features/planning/ShowPlanningOnMap";
import {
  readMapDevicePreferences,
  writeMapDevicePreferences,
  defaultMapDevicePreferences,
} from "@/src/features/maps/mapDevicePreferences";

import {
  canReadMapPlan,
  mapContextKey,
  mapContextCameraKind,
  resolveMapContext,
  ordinaryPlanningPoints,
  type MapContextFilter,
  type MapContextPoint,
} from "../contextFilters";

import { findSnapshotRow } from "@/src/shared/snapshotRows";

// An inactive layer should not invalidate marker calculations on a camera update.
const EMPTY_LAYER: never[] = [];

type SurpriseSession = {
  contextKey: string;
  viewerEpoch: number;
  area: MapViewport;
  origin: MapViewport;
  picked: SurpriseCandidate;
  pending: boolean;
  revision: number;
  canReturn: boolean;
};

function MapControl({
  label,
  hint,
  onPress,
  children,
  expanded,
  selected,
  disabled,
}: {
  expanded?: boolean;
  selected?: boolean;
  disabled?: boolean;
  label: string;
  hint?: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{
        ...(expanded === undefined ? {} : { expanded }),
        ...(selected === undefined ? {} : { selected }),
      }}
      aria-expanded={expanded}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 22,
        borderWidth: selected ? 1 : 0,
        borderColor: colors.green,
        backgroundColor: selected ? colors.lime : "transparent",
        boxShadow: "0 2px 6px #132d291A",
        opacity: disabled ? 0.55 : pressed ? 0.78 : 1,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      {!selected && <GlassLayer radius={22} />}
      <View>{children}</View>
    </Pressable>
  );
}

function validPhysicalPlace(
  place: ActivityPlace,
): place is ActivityPlace & { latitude: number; longitude: number } {
  return (
    place.online_url == null &&
    place.latitude != null &&
    place.longitude != null &&
    isValidCoordinate({ latitude: place.latitude, longitude: place.longitude })
  );
}

export default function MapScreen() {
  const mapIsFocused = usePathname() === "/";
  const [askGroupViewerKey, setAskGroupViewerKey] = useState<string | null>(null);
  const [planningPinSelection, setPlanningPinSelection] = useState<{ viewer: string | null; id: string; idea?: MapContextPoint } | null>(null);
  const { colors, styles } = useTheme();
  const { showAvatars } = usePreferences();
  const reducedMotion = useReducedMotion();
  const [mapPreferences, setMapPreferences] = useState(
    defaultMapDevicePreferences,
  );
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [calm, setCalm] = useState(false);
  const [rightOpacity] = useState(() => new Animated.Value(1));
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gestureInProgress = useRef(false);
  const [pulseSelection, setPulseSelection] = useState<{
    scope: string;
    place: PulsePlace;
  } | null>(null);
  const [contextPoint, setContextPoint] = useState<{
    x: number;
    y: number;
    latitude: number;
    longitude: number;
  } | null>(null);
  const [addUpdate, setAddUpdate] = useState(false);
  const [initialAnswers, setInitialAnswers] = useState<
    PulseAnswers | undefined
  >();
  const [pulsePopToken, setPulsePopToken] = useState(0);
  const [pulsePopPlaceKey, setPulsePopPlaceKey] = useState<
    string | undefined
  >();
  const [mapPreferenceError, setMapPreferenceError] = useState("");
  const [spacePreviewId, setSpacePreviewId] = useState<string | null>(null);

  const exploration = useExploration();
  const [feedbackAction, setFeedbackAction] = useState(0);
  const [dismissedFeedback, setDismissedFeedback] = useState(0);
  const [dismissedGuestEmpty, setDismissedGuestEmpty] = useState(false);
  const [feedbackResult, setFeedbackResult] = useState(0);
  const resolvedFeedback = useRef(0);
  const [dismissedMapError, setDismissedMapError] = useState<string | null>(
    null,
  );
  const nearMeArea = useRef<ExplorationArea | null>(null);
  useEffect(() => {
    if (exploration.area?.kind === "near-me" && exploration.area.coordinate)
      nearMeArea.current = exploration.area;
  }, [exploration.area]);
  const {
    data,
    userId,
    viewerEpoch,
    demo,
    loading,
    act,
    searchDirectory,
    refresh,
    getViewerEpoch,
  } = useBeacon();
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const params = useLocalSearchParams<{
    rewardDiscovery?: string;
    beacon?: string;
    person?: string;
    created?: string;
    search?: string;
    mapDiscovery?: string;
    mapPlan?: string;
    mapThread?: string;
    pickLocation?: string;
    locationPicker?: string;
    inviteeIds?: string;
    statusSourceId?: string;
    startsAt?: string;
    fromMap?: string;
    latitude?: string;
    longitude?: string;
    placeLabel?: string;
    timezone?: string;
  }>();
  useEffect(() => {
    if (params.rewardDiscovery && mapIsFocused && userId && !demo && !loading)
      void recordRewardDiscovery(userId, "map").catch(() => {});
  }, [demo, loading, mapIsFocused, params.rewardDiscovery, userId]);
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [mapSize, setMapSize] = useState({ width, height });
  const mapNow = useNow(30000, mapIsFocused);
  const availabilityExpiry = useMemo(
    () => nextAvailabilityExpiry(data.viewer_id === userId ? data.presence : undefined, mapNow),
    [data.presence, data.viewer_id, mapNow, userId],
  );
  const now = Math.max(mapNow, useAvailabilityNow(availabilityExpiry, mapIsFocused));
  const [interestFocusViewer, setInterestFocusViewer] = useState<string | null>(null);
  const [freeFocusViewer, setFreeFocusViewer] = useState<string | null>(null);
  const focusInterests = !!userId && interestFocusViewer === userId;
  const focusFree = !!userId && freeFocusViewer === userId;
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [quickMenu, setQuickMenu] = useState<DiscoveryMenu>(null);
  const [lastFriendScope, setLastFriendScope] =
    useState<NonNullable<typeof exploration.filters.friendScope>>("friends");
  const [discoveryViewer, setDiscoveryViewer] = useState<string | null>(null);
  const discoveryActive = !!userId && discoveryViewer === userId;
  const discoveryRestore = useRef<{
    viewerId: string;
    camera: MapViewport | null;
    categories: Category[];
    selected: string | null;
    person: string | null;
    squad: string | null;
    detail: MapBeaconFeature | null;
    cameraChanged: boolean;
    categoriesChanged: boolean;
    selectionChanged: boolean;
  } | null>(null);
  const viewerKey = `${userId}:${viewerEpoch}:${demo}`;
  const previousPlanState = useRef<{
    viewerKey: string;
    camera: MapViewport | null;
    selected: string | null;
    person: string | null;
    detail: MapBeaconFeature | null;
  } | null>(null);
  const previousContextCamera = useRef<MapViewport | null>(null);
  const previousDecisionCamera = useRef(new Map<string, { viewerKey: string; camera: MapViewport | null }>());
  const [contextState, setContextState] = useState<{
    viewerId: string | null;
    viewerKey: string;
    filters: MapContextFilter[];
  }>({ viewerId: userId, viewerKey, filters: [] });
  const contextViews = useMemo(
    () =>
      contextState.viewerKey === viewerKey && !discoveryActive
        ? contextState.filters.flatMap((filter) => {
            const view = resolveMapContext(data, userId, filter);
            return view ? [view] : [];
          })
        : [],
    [contextState, data, userId, viewerKey, discoveryActive],
  );
  const mostRecentContext = contextViews.at(-1);
  const threadFocus = mostRecentContext?.key.startsWith("context:thread:") ? mostRecentContext : undefined;
  const focusedThread = threadFocus && data.planning_threads.find((thread) => `context:thread:${thread.id}` === threadFocus.key);
  const decisionFocusKind = focusedThread?.kind === "vote" || focusedThread?.kind === "draw" ? focusedThread.kind : undefined;
  const planFocus = threadFocus ? undefined : [...contextViews].reverse().find((view) => view.key.startsWith("context:plan:"));
  const activeContext = planFocus ?? threadFocus;
  const displayedContexts = useMemo(
    () => (activeContext ? [activeContext] : contextViews),
    [activeContext, contextViews],
  );
  const contextPoints = useMemo(
    () => [
      ...new Map(
        displayedContexts
          .flatMap((view) => view.points)
          .map((point) => [point.id, point]),
      ).values(),
    ],
    [displayedContexts],
  );
  const contextPaths = useMemo(
    () => displayedContexts.flatMap((view) => view.paths),
    [displayedContexts],
  );
  const [detailTab, setDetailTab] = useState<MapBeaconFeature | null>(null);
  const [squadPreviewId, setSquadPreviewId] = useState<string | null>(null);
  const [organizationPreviewId, setOrganizationPreviewId] = useState<
    string | null
  >(null);
  const [myBeaconsOpen, setMyBeaconsOpen] = useState(false);
  const myBeacons = useMemo(() => myBeaconsOpen
    ? selectMyMapBeacons(data, userId, now)
    : { hosting: [], joined: [] }, [myBeaconsOpen, data, userId, now]);
  const [compassBusy, setCompassBusy] = useState(false);
  const [compassMessage, setCompassMessage] = useState("");
  const [compassSheetOpen, setCompassSheetOpen] = useState(false);
  const [mapControlSettingsOpen, setMapControlSettingsOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [weatherButtonWidth, setWeatherButtonWidth] = useState(120);
  const [bearing, setBearing] = useState(0);
  const [sheetMapHeight, setSheetMapHeight] = useState<number | null>(null);

  const closePopovers = useCallback(() => {
    setCompassSheetOpen(false);
    setMapControlSettingsOpen(false);
    setWeatherOpen(false);
    setQuickMenu(null);
  }, []);
  const onSheetMapHeight = useCallback(
    (height: number) => {
      setSheetMapHeight(height);
      closePopovers();
    },
    [closePopovers],
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const [mapAnchor, setMapAnchor] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [clusterCenter, setClusterCenter] = useState<Coordinate | null>(null);
  const [clusterCoordinates, setClusterCoordinates] = useState<Coordinate[]>(
    [],
  );
  const countClusterPeople = useCallback(
    (members: import("@/src/features/maps/cluster").ClusterPoint[]) =>
      clusterPeople(
        data,
        [],
        members
          .filter((row) => row.kind === "person")
          .map((row) => row.id.slice(7)),
        userId,
      ).length,
    [data, userId],
  );
  const [clusterSelectionId, setClusterSelectionId] = useState<string | null>(
    null,
  );
  const [clusterSection, setClusterSection] = useState<"Beacons" | "Friends" | "Planning">(
    "Beacons",
  );
  const [clusterActivityIds, setClusterActivityIds] = useState<string[] | null>(
    null,
  );
  const [clusterPersonIds, setClusterPersonIds] = useState<string[] | null>(
    null,
  );
  const [clusterPlanningIds, setClusterPlanningIds] = useState<string[]>([]);
  const [placeSearchOpen, setPlaceSearchOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [placeSearchHeaderHeight, setPlaceSearchHeaderHeight] = useState(160);
  const [createdNotice, setCreatedNotice] = useState(false);
  const [viewport, setViewport] = useState<MapViewport | null>(null);
  const weather = useMapWeather(
    viewport,
    mapPreferences.showWeather && mapIsFocused,
  );
  const condition = weather.value
    ? weatherCondition(weather.value.code, weather.value.isDay)
    : null;
  const WeatherIcon =
    (
      {
        sun: Sun,
        moon: Moon,
        cloud: Cloud,
        fog: CloudFog,
        rain: CloudRain,
        storm: CloudLightning,
        snow: Snowflake,
      } as const
    )[condition?.icon as "sun"] ?? Cloud;

  useEffect(() => {
    // Defer dismissal to the next frame as route selection or map scale settles.
    const frame = requestAnimationFrame(closePopovers);
    return () => cancelAnimationFrame(frame);
  }, [selected, person, detailTab, closePopovers]);
  useEffect(() => {
    if (weather.visible) return;
    const frame = requestAnimationFrame(() => setWeatherOpen(false));
    return () => cancelAnimationFrame(frame);
  }, [weather.visible]);

  const [targetRevision, setTargetRevision] = useState(0);
  const pulse = usePulse({
    enabled: preferencesReady && mapPreferences.liveUpdates && mapIsFocused,
    bounds: viewport?.bounds ?? null,
    zoom: viewport?.zoom ?? 13,
  });
  const pulseScopeKey = pulse.scopeKey;
  const scopedPlace =
    pulseSelection?.scope === pulseScopeKey ? pulseSelection.place : null;
  const pulsePlace = useMemo(() =>
    scopedPlace?.placeKey.startsWith("saved:") &&
    !data.places.some((place) => {
      const activity = findSnapshotRow(data.activities, "id", place.activity_id);
      return (
        !!userId &&
        data.viewer_id === userId &&
        !!activity &&
        canReadBeaconActivity(data, activity, userId) &&
        canReadBeaconMeetingDetails(data, activity, userId) &&
        savedPulsePlace(place)?.placeKey === scopedPlace.placeKey
      );
    })
      ? null
      : scopedPlace, [data, scopedPlace, userId]);
  function setPulsePlace(place: PulsePlace | null) {
    setPulseSelection(place ? { scope: pulseScopeKey, place } : null);
  }
  function dismissLocationMenu() {
    setContextPoint(null);
    if (contextPoint) setPulsePlace(null);
  }
  useEffect(() => {
    // Clear stale map anchors after the provider/focus transition settles.
    const frame = requestAnimationFrame(() => {
      if (!pulsePlace) setContextPoint(null);
      else if (!mapIsFocused && contextPoint) {
        setContextPoint(null);
        setPulseSelection(null);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [mapIsFocused, pulsePlace, contextPoint]);

  const knownPulsePlaces = useMemo(
    () => [
      ...(pulse.demoPlaces ?? []),
      ...data.places.flatMap((place) => {
        const activity = findSnapshotRow(data.activities, "id", place.activity_id);
        if (
          !userId ||
          !activity ||
          !canReadBeaconActivity(data, activity, userId) ||
          !canReadBeaconMeetingDetails(data, activity, userId)
        )
          return [];
        const result = savedPulsePlace(place);
        return result ? [result] : [];
      }),
    ],
    [data, userId, pulse.demoPlaces],
  );
  const placeSummary =
    mapPreferences.liveUpdates && pulsePlace
      ? pulse.summaries.find(
          (summary) => summary.placeKey === pulsePlace.placeKey,
        )
      : undefined;

  const [mapStyle, setMapStyle] = useState<MapStyle>("standard");
  const [controlCommand, setControlCommand] = useState<
    MapControlCommand | undefined
  >();
  const [surprise, setSurprise] = useState<SurpriseSession | null>(null);
  const surpriseRef = useRef<SurpriseSession | null>(null);
  const surpriseRevision = useRef(0);
  const [surpriseCycle] = useState(() => new SurpriseCycle());
  const [surpriseMessage, setSurpriseMessage] = useState("");
  const surpriseContextKey = JSON.stringify([
    viewerKey,
    exploration.filters,
    exploration.query,
    exploration.area,
  ]);
  function updateSurprise(next: SurpriseSession | null) {
    surpriseRef.current = next;
    setSurprise(next);
  }
  function cancelSurprise() {
    const previous = surpriseRef.current;
    updateSurprise(null);
    if (previous?.pending) {
      setSelected((id) => (id === previous.picked.id ? null : id));
      setPublicSelection((id) => (id === previous.picked.id ? null : id));
    }
  }
  const selectedCategories = useMemo(
    () => selectedBeaconCategories(exploration.filters),
    [exploration.filters],
  );
  const setSelectedCategories = useCallback(
    (categories: Category[]) => {
      if (discoveryRestore.current)
        discoveryRestore.current.categoriesChanged = true;
      exploration.setFilters({
        ...exploration.filters,
        categories,
        category: "All categories",
      });
    },
    [exploration],
  );
  const discoveryFriends = useMemo(
    () =>
      prepareDiscoveryFriends(data, userId, exploration.filters.friendScope),
    [data, userId, exploration.filters.friendScope],
  );
  const friendChoices = useMemo(
    () =>
      userId && data.viewer_id === userId
        ? [
            { id: "friends" as const, label: "All Friends" },
            { id: "favorites" as const, label: "Starred Friends" },
            ...data.lists
              .filter((list) => list.owner_id === userId)
              .map((list) => ({
                id: `custom:${list.id}` as const,
                label: list.name,
              })),
          ]
        : [],
    [data, userId],
  );
  const friendLabel = discoveryFriendScopeLabel(
    data,
    userId,
    exploration.filters.friendScope,
  );
  const profileInterests = useMemo(() => data.viewer_id === userId
      ? (data.profiles.find((p) => p.id === userId)?.interests ?? [])
      : [], [data.profiles, data.viewer_id, userId]);
  const personalizedRanking =
    exploration.filters.personalizedRanking !== false &&
    profileInterests.length > 0;
  const [recentSearchState, setRecentSearchState] = useState(() => ({
    viewerId: userId,
    queries: getRecentMapSearchQueries(userId),
  }));
  const [offline, setOffline] = useState(false);
  const [pickMode, setPickMode] = useState(false);
  const [pickingDraft, setPickingDraft] = useState(false);
  const pickRestore = useRef<{ viewer: string | null; query: string } | null>(
    null,
  );
  const [locationPickError, setLocationPickError] = useState("");
  const creationLocationContext = useRef<Record<string, string>>({});
  const [selectedPlace, setSelectedPlace] = useState<{
    latitude: number;
    longitude: number;
    label: string;
    source?: "hold" | "button" | "search" | "place";
    phase?: "placement" | "menu";
    knownPlace?: PulsePlace;
  } | null>(null);
  const selectedPlaceReadable =
    !selectedPlace?.knownPlace?.placeKey.startsWith("saved:") || !!pulsePlace;
  useEffect(() => {
    if (selectedPlaceReadable) return;
    const frame = requestAnimationFrame(() => {
      const previous = pickRestore.current;
      pickRestore.current = null;
      setSelectedPlace(null);
      setPickMode(false);
      setPlaceSearchOpen(false);
      if (previous?.viewer === userId) exploration.setQuery(previous.query);
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedPlaceReadable, userId, exploration]);

  const processedRouteSelection = useRef<string | null>(null);
  const clearRouteSelection = useCallback(() => {
    processedRouteSelection.current = JSON.stringify([
      userId,
      params.beacon ?? "",
      params.person ?? "",
    ]);
    router.setParams({ beacon: undefined, person: undefined });
  }, [userId, params.beacon, params.person]);
  useEffect(() => {
    let active = true;
    void readMapDevicePreferences()
      .then((preferences) => {
        if (!active) return;
        setMapPreferences(preferences);
        setMapStyle(preferences.style);
        if (!exploration.area && preferences.camera)
          exploration.setArea({
            kind: "viewport",
            label: "Last map view",
            coordinate: preferences.camera.center,
            zoom: preferences.camera.zoom,
            bounds: preferences.camera.bounds,
          });
        setPreferencesReady(true);
      })
      .catch(() => {
        if (active) {
          setPreferencesReady(true);
          setMapPreferenceError("Map preferences could not be loaded.");
        }
      });
    return () => {
      active = false;
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
    // Restore once. Later user camera selections always win.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    Animated.timing(rightOpacity, {
      toValue: calm ? 0.4 : 1,
      duration: reducedMotion ? 120 : 180,
      useNativeDriver: true,
    }).start();
  }, [calm, reducedMotion, rightOpacity]);
  function updateMapPreference(patch: Partial<typeof mapPreferences>) {
    setMapPreferences((current) => ({ ...current, ...patch }));
    void writeMapDevicePreferences(patch).catch(() =>
      setMapPreferenceError(
        "This map preference could not be saved. Try again.",
      ),
    );
  }
  function gestureChanged(active: boolean) {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    if (active) {
      if (gestureInProgress.current) return;
      gestureInProgress.current = true;
      setCalm(true);
      if (!pickMode) dismissLocationMenu();
    } else
      idleTimer.current = setTimeout(() => {
        setCalm(false);
        gestureInProgress.current = false;
      }, 400);
  }
  function choosePulsePlace(place: PulsePlace) {
    cancelSurprise();
    setCompassSheetOpen(false);
    const existing = mapPreferences.liveUpdates
      ? pulse.summaries.find(
          (summary) =>
            summary.placeKey === place.placeKey && summary.recentCount > 0,
        )
      : undefined;
    // Preserve the provider name while using this exact place's canonical
    // identity. Nearby-name matching must never select another update target.
    const canonicalPlace = existing
      ? {
          ...place,
          category: existing.category,
        }
      : place;
    clearRouteSelection();
    setSelected(null);
    setPerson(null);
    setClusterActivityIds(null);
    setClusterPersonIds(null);
    setContextPoint(null);
    setMapAnchor(null);
    setPulsePlace(canonicalPlace);
    setAddUpdate(false);
    setInitialAnswers(undefined);
    setPlaceSearchOpen(false);
    if (!pickRestore.current)
      pickRestore.current = { viewer: userId, query: exploration.query };
    closePopovers();
    setPickingDraft(false);
    setPickMode(true);
    setSelectedPlace({
      latitude: canonicalPlace.lat,
      longitude: canonicalPlace.lng,
      label: canonicalPlace.name,
      source: "place",
      knownPlace: canonicalPlace,
      phase: "menu",
    });
  }
  function openAddUpdate(answers?: PulseAnswers) {
    if (!mapPreferences.liveUpdates) updateMapPreference({ liveUpdates: true });
    setInitialAnswers(answers);
    setContextPoint(null);
    setAddUpdate(true);
  }
  function createAtPulsePlace() {
    if (!pulsePlace) return;
    dismissLocationMenu();
    router.push({
      pathname: "/create",
      params: {
        latitude: String(pulsePlace.lat),
        longitude: String(pulsePlace.lng),
        placeLabel: pulsePlace.name,
        editor: "yes",
      },
    });
  }
  function directionsAtPulsePlace() {
    if (!pulsePlace) return;
    const url = physicalDirectionsUrl(pulsePlace.lat, pulsePlace.lng);
    dismissLocationMenu();
    if (url) void Linking.openURL(url).catch(() => {});
  }

  useEffect(() => {
    if (params.search !== "yes") return;
    const timer = setTimeout(() => {
      setPlaceSearchOpen(true);
      router.setParams({ search: undefined });
    }, 0);
    return () => clearTimeout(timer);
  }, [params.search]);
  useEffect(() => {
    if (params.created !== "yes") return;
    router.setParams({ created: undefined });
    const show = setTimeout(() => setCreatedNotice(true), 0);
    const hide = setTimeout(() => setCreatedNotice(false), 3200);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [params.created]);
  useEffect(() => {
    let mounted = true;
    const checkNetwork = async () => {
      try {
        const state = await Network.getNetworkStateAsync();
        if (mounted)
          setOffline(
            state.isConnected === false || state.isInternetReachable === false,
          );
      } catch {
        if (mounted) setOffline(false);
      }
    };
    void checkNetwork();
    const timer = setInterval(() => void checkNetwork(), 25_000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  const snapshotReady = !!userId && data.viewer_id === userId;
  const friends = useMemo(() => new Set(friendIds(data, userId ?? "")), [data, userId]);
  const selectedPersonLocation = useMemo(() =>
    person && userId && (person === userId || friends.has(person))
      ? selectFreshVisiblePersonLocation(data, person, userId, now)
      : undefined, [data, person, userId, now, friends]);
  const routeSelectedPersonLocation = useMemo(() =>
    params.person &&
    userId &&
    (params.person === userId || friends.has(params.person))
      ? selectFreshVisiblePersonLocation(data, params.person, userId, now)
      : undefined, [data, params.person, userId, now, friends]);

  const discoveryIds = useMemo(
    () =>
      discoveryActive
        ? new Set(
            (["Active", "Upcoming"] as const)
              .flatMap((period) =>
                discoveryActivities(
                  data,
                  userId,
                  now,
                  period,
                  exploration.query,
                  { ...exploration.filters, categories: selectedCategories },
                  exploration.area,
                ),
              )
              .map((activity) => activity.id),
          )
        : null,
    [
      discoveryActive,
      data,
      userId,
      now,
      exploration.query,
      exploration.filters,
      exploration.area,
      selectedCategories,
    ],
  );

  const safeActivities = useMemo(() => {
    if (!userId || data.viewer_id !== userId) return [];
    const selectedSquad = data.squads.find(
      (row) => row.id === exploration.filters.audience,
    );
    const categories = selectedCategories;
    return data.activities
      .filter((activity) => withinMapBeaconWindow(activity, now))
      .filter((activity) => !discoveryIds || discoveryIds.has(activity.id))
      .filter(
        (activity) =>
          !discoveryActive ||
          (activity.mode !== "solo" &&
            !(
              activity.plan_id &&
              activity.plan_step &&
              activity.plan_started_at == null
            )),
      )
      .filter((activity) =>
        matchesBeaconFilters(
          data,
          activity,
          userId,
          selectedSquad
            ? { ...exploration.filters, audience: "Everyone" }
            : exploration.filters,
          now,
          {
            query: exploration.query,
            friends: discoveryFriends,
          },
        ),
      )
      .filter(
        (activity) =>
          !selectedSquad ||
          beaconHasSquadParticipant(data, activity, selectedSquad.id, userId),
      )
      .filter((activity) =>
        matchesSelectedCategories(activity.category, categories),
      );
  }, [
    data,
    exploration.filters,
    exploration.query,
    now,
    selectedCategories,
    userId,
    discoveryActive,
    discoveryIds,
    discoveryFriends,
  ]);

  const availabilityActivities = useMemo(
    () =>
      snapshotReady && userId
        ? data.activities.filter((activity) =>
            canReadBeaconActivity(data, activity, userId),
          )
        : [],
    [data, snapshotReady, userId],
  );

  const safePlaces = useMemo(() => {
    if (!userId) return [];
    if (data.viewer_id !== userId) return [];
    return data.places.filter((place) =>
      canViewBeaconMeetingDetails(data, place.activity_id, userId),
    );
  }, [data, userId]);
  const physicalPlaceActivityIds = useMemo(
    () => new Set(safePlaces.filter(validPhysicalPlace).map((place) => place.activity_id)),
    [safePlaces],
  );
  const safePlacesByActivity = useMemo(() => {
    const places = new Map<string, (typeof safePlaces)[number]>();
    for (const place of safePlaces) {
      if (!places.has(place.activity_id)) places.set(place.activity_id, place);
    }
    return places;
  }, [safePlaces]);

  const followingIds = useMemo(() => followedBeaconIds(data, userId), [data, userId]);
  const onlyFollowing = !!exploration.filters.onlyFollowing;
  const strictActivities = useMemo(
    () =>
      safeActivities.filter(
        (activity) =>
          (!onlyFollowing || followingIds.has(activity.id)) &&
          !!userId &&
          showBeaconOnMap(
            data,
            activity,
            userId,
            {
              personId: discoveryActive ? null : person,
              squadId:
                (discoveryActive ? null : squadPreviewId) ??
                exploration.filters.audience,
            },
            now,
          ),
      ),
    [
      safeActivities,
      onlyFollowing,
      followingIds,
      discoveryActive,
      userId,
      data,
      person,
      squadPreviewId,
      exploration.filters.audience,
      now,
    ],
  );
  const normalActivities = useMemo(() => focusInterests ? strictActivities.filter((activity) => profileInterests.some((interest) => matchesSearch(interest, activity.title, activity.category, activity.description))) : strictActivities, [focusInterests, strictActivities, profileInterests]);
  const activities = useMemo(
    () => [
      ...new Map(
        [
          ...normalActivities,
          ...contextViews.flatMap((view) => view.activities),
        ].map((activity) => [activity.id, activity]),
      ).values(),
    ],
    [normalActivities, contextViews],
  );

  const visibleActivities = useMemo(() => {
    if (!viewport) return activities;
    const visibleArea: ExplorationArea = {
      kind: "viewport",
      label: "Visible map area",
      coordinate: viewport.center,
      zoom: viewport.zoom,
      bounds: viewport.bounds,
    };
    return activities.filter((activity) => {
      const place = safePlacesByActivity.get(activity.id);
      return (
        place?.online_url != null ||
        matchesExplorationArea(
          visibleArea,
          place && validPhysicalPlace(place)
            ? { latitude: place.latitude, longitude: place.longitude }
            : null,
        )
      );
    });
  }, [activities, safePlacesByActivity, viewport]);

  const visiblePlans = useMemo(
    () =>
      userId && data.viewer_id === userId
        ? data.plans.filter((plan) => canReadMapPlan(data, plan, userId))
        : [],
    [data, userId],
  );
  const planFilterOptions = useMemo(
    () =>
      visiblePlans.map((plan) => {
        const sameTitle = visiblePlans.filter(
          (other) => other.title === plan.title,
        );
        const sameDate = sameTitle.filter(
          (other) => other.start_date === plan.start_date,
        );
        return {
          id: plan.id,
          label:
            sameTitle.length === 1
              ? plan.title
              : `${plan.title} · ${plan.start_date}${sameDate.length > 1 ? ` · ${plan.id.slice(0, 8)}` : ""}`,
        };
      }),
    [visiblePlans],
  );

  const mapAudiences = useMemo<MapAudienceChoice[]>(
    () =>
      userId && data.viewer_id === userId
        ? [
            ...data.lists
              .filter((list) => {
                const owner = data.profiles.find(
                  (profile) => profile.id === list.owner_id,
                );
                const member =
                  list.owner_id === userId ||
                  data.list_members.some(
                    (row) => row.list_id === list.id && row.user_id === userId,
                  );
                const blocked = data.blocks.some(
                  (row) =>
                    (row.blocker_id === list.owner_id &&
                      row.blocked_id === userId) ||
                    (row.blocker_id === userId &&
                      row.blocked_id === list.owner_id),
                );
                return (
                  member &&
                  !blocked &&
                  (list.owner_id === userId ||
                    (!!owner && canViewProfile(data, owner, userId)))
                );
              })
              .map((list) => ({
                id: list.id,
                label: list.name,
                kind: "List" as const,
              })),
            ...data.squads
              .filter((squad) => canOpenSquadProfile(data, squad.id, userId))
              .map((squad) => ({
                id: squad.id,
                label: squad.name,
                kind: "Squad" as const,
              })),
            ...data.organizations
              .filter((organization) => {
                if (
                  !activeOrganizationRole(
                    organization,
                    data.organization_members,
                    userId,
                  )
                )
                  return false;
                if (
                  data.organization_bans.some(
                    (ban) =>
                      ban.organization_id === organization.id &&
                      ban.user_id === userId,
                  )
                )
                  return false;
                return !data.blocks.some(
                  (block) =>
                    (block.blocker_id === organization.owner_id &&
                      block.blocked_id === userId) ||
                    (block.blocker_id === userId &&
                      block.blocked_id === organization.owner_id),
                );
              })
              .map((organization) => ({
                id: organization.id,
                label: organization.name,
                kind: "Network" as const,
              })),
          ]
        : [],
    [data, userId],
  );

  const squadMembers = useMemo(() => {
    if (!userId || !snapshotReady || exploration.filters.audience !== "Squads") return null;
    const readable = new Set(data.squads
      .filter((squad) => canOpenSquadProfile(data, squad.id, userId))
      .map((squad) => squad.id));
    return new Set(data.squad_members
      .filter((member) => readable.has(member.squad_id))
      .map((member) => member.user_id));
  }, [data, userId, snapshotReady, exploration.filters.audience]);
  const strictLocations = useMemo(
    () =>
      data.locations.filter((location) => {
        if (
          discoveryActive ||
          !snapshotReady ||
          !userId ||
          (location.owner_id !== userId &&
            !friends.has(location.owner_id)) ||
          !showAvatars ||
          !mapPreferences.showFriends ||
          !locationIsFresh(location, new Date(now))
        )
          return false;
        if (
          location.latitude == null ||
          location.longitude == null ||
          !isValidCoordinate({
            latitude: location.latitude,
            longitude: location.longitude,
          })
        )
          return false;
        const isSelectedPerson = selectedPersonLocation?.id === location.id;
        if (
          exploration.filters.friendScope &&
          location.owner_id !== userId &&
          !isSelectedPerson &&
          !discoveryFriends.people.has(location.owner_id)
        )
          return false;
        const audience = exploration.filters.audience;
        const audienceMatches =
          isSelectedPerson ||
          audience === "Everyone" ||
          (audience === "Friends"
            ? friends.has(location.owner_id)
            : audience === "Public"
              ? false
              : audience === "Squads"
                ? squadMembers?.has(location.owner_id)
                : data.squad_members.some(
                    (member) =>
                      member.user_id === location.owner_id &&
                      member.squad_id === audience,
                  ));
        if (
          !audienceMatches ||
          !canViewProfile(data, location.owner_id, userId)
        )
          return false;
        return true;
      }),
    [
      data,
      exploration.filters.audience,
      exploration.filters.friendScope,
      discoveryFriends,
      friends,
      squadMembers,
      now,
      selectedPersonLocation?.id,
      discoveryActive,
      showAvatars,
      mapPreferences.showFriends,
      snapshotReady,
      userId,
    ],
  );
  const freePeople = useMemo(() => new Set(data.viewer_id === userId && userId ? data.presence?.filter((row) => activeAvailability(row, now)?.status === "available").map((row) => row.owner_id) : []), [data.presence, data.viewer_id, now, userId]);
  const mapLocations = useMemo(() => focusFree ? strictLocations.filter((location) => freePeople.has(location.owner_id)) : strictLocations, [focusFree, freePeople, strictLocations]);

  const query = exploration.query.trim();
  const searchOverlayOpen = placeSearchOpen || params.search === "yes";
  const searchOrigin = exploration.area?.coordinate ?? viewport?.center;
  const publicDiscovery = usePublicBeacons(
    query,
    surprise?.contextKey === surpriseContextKey
      ? surprise.area.center
      : (exploration.area?.coordinate ?? viewport?.center),
  );
  const [publicSelection, setPublicSelection] = useState<string | null>(null);
  const communityActivityIds = useMemo(() => [
    ...activities.map((row) => row.id),
    ...publicDiscovery.rows.map((row) => row.activity_id),
    ...(selected ? [selected] : []),
  ], [activities, publicDiscovery.rows, selected]);
  const beaconCommunities = useBeaconCommunities(communityActivityIds);
  const areaLabel = exploration.area?.label ?? null;
  const rankedPublic = useMemo(() => rankPublicBeaconSummaries(
    publicDiscovery.rows, personalizedRanking ? profileInterests : [],
    areaLabel, now, beaconCommunities.rows,
  ), [areaLabel, beaconCommunities.rows, now, personalizedRanking, profileInterests, publicDiscovery.rows]);
  const selectedPublic = publicDiscovery.rows.find(
    (row) => row.activity_id === publicSelection,
  );
  const hasContexts = contextViews.length > 0;
  const strictPublicMapRows = useMemo(() => publicMapBeacons(
    rankedPublic,
    exploration.filters,
    selectedCategories,
    onlyFollowing ? strictActivities
      .filter(row => physicalPlaceActivityIds.has(row.id))
      .map(row => row.id) : [...strictActivities, ...activities].map((row) => row.id),
    hasContexts,
    viewport,
    now,
    { data, viewerId: userId, now, friends: discoveryFriends, followingIds },
  ), [activities, strictActivities, data, discoveryFriends, exploration.filters, followingIds, hasContexts,
    now, onlyFollowing, physicalPlaceActivityIds, rankedPublic, selectedCategories, userId, viewport]);
  const publicMapRows = useMemo(() => focusInterests ? strictPublicMapRows.filter((row) => profileInterests.some((interest) => matchesSearch(interest, row.title, row.category, ...row.interest_tags))) : strictPublicMapRows, [focusInterests, profileInterests, strictPublicMapRows]);
  const focusBackground = useMemo(() => {
    if ((!focusInterests && !focusFree) || !viewport || hasContexts) return undefined;
    const area: ExplorationArea = { kind: "viewport", label: "Visible map area", coordinate: viewport.center, zoom: viewport.zoom, bounds: viewport.bounds };
    const matches = new Set(activities.map((row) => row.id));
    const eligible = new Set(strictActivities.map((row) => row.id));
    const matchingPublic = new Set(publicMapRows.map((row) => row.activity_id));
    const points = [
      ...(focusInterests ? safePlaces.flatMap((place) => validPhysicalPlace(place) && eligible.has(place.activity_id) && !matches.has(place.activity_id) && selected !== place.activity_id ? [{ id: `focus:${place.activity_id}`, kind: "beacon" as const, latitude: place.latitude, longitude: place.longitude }] : []) : []),
      ...(focusInterests ? strictPublicMapRows.flatMap((row) => !matchingPublic.has(row.activity_id) && publicSelection !== row.activity_id && row.coarse_lat != null && row.coarse_lng != null ? [{ id: `focus:public:${row.activity_id}`, kind: "beacon" as const, latitude: row.coarse_lat, longitude: row.coarse_lng }] : []) : []),
      ...(focusFree ? strictLocations.flatMap((row) => row.latitude != null && row.longitude != null && !freePeople.has(row.owner_id) && person !== row.owner_id ? [{ id: `focus:person:${row.owner_id}`, kind: "person" as const, latitude: row.latitude, longitude: row.longitude }] : []) : []),
    ];
    return [...new Map(points.filter((point) => matchesExplorationArea(area, point)).map((point) => [point.id, point])).values()].slice(0, 6);
  }, [focusInterests, focusFree, viewport, hasContexts, activities, strictActivities, publicMapRows, safePlaces, selected, strictPublicMapRows, publicSelection, strictLocations, freePeople, person]);
  const surpriseArea =
    surprise?.contextKey === surpriseContextKey ? surprise.area : viewport;
  const surprisePublic = useMemo(() => publicMapBeacons(
    rankedPublic,
    exploration.filters,
    selectedCategories,
    normalActivities
      .filter((activity) => physicalPlaceActivityIds.has(activity.id))
      .map((a) => a.id),
    hasContexts,
    surpriseArea,
    now,
    { data, viewerId: userId, now, friends: discoveryFriends, followingIds },
  ), [rankedPublic, exploration.filters, selectedCategories, normalActivities, physicalPlaceActivityIds,
    hasContexts, surpriseArea, now, data, userId, discoveryFriends, followingIds]);
  const surprisePool = useMemo(() => surprise ? surpriseCandidates(
    data,
    userId,
    normalActivities,
    surprisePublic,
    exploration.filters,
    surpriseArea,
    now,
  ) : [], [surprise, data, userId, normalActivities, surprisePublic, exploration.filters, surpriseArea, now]);
  const surprisePoolKey = JSON.stringify(surprisePool);
  useEffect(() => {
    if (!surprise) return;
    const invalid =
      surprise.contextKey !== surpriseContextKey ||
      surprise.viewerEpoch !== viewerEpoch ||
      !!planFocus ||
      !snapshotReady;
    const candidate = surprisePool.find(
      (c) => c.id === surprise.picked.id && c.kind === surprise.picked.kind,
    );
    const removed =
      !candidate ||
      JSON.stringify(candidate.coordinate) !==
        JSON.stringify(surprise.picked.coordinate);
    if (!invalid && !removed && controlCommand?.revision === surprise.revision)
      return;
    const frame = requestAnimationFrame(() => cancelSurprise());
    return () => cancelAnimationFrame(frame);
    // Candidate identity and command tokens drive invalidation, not unrelated snapshot object changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    surpriseContextKey,
    surprisePoolKey,
    viewerEpoch,
    planFocus,
    snapshotReady,
    controlCommand?.revision,
    surprise,
  ]);

  function pickSurprise(eventTime: number) {
    if (
      surpriseRef.current?.pending ||
      planFocus ||
      pickMode ||
      !snapshotReady ||
      !viewport
    )
      return;
    const old =
      surpriseRef.current?.contextKey === surpriseContextKey
        ? surpriseRef.current
        : null;
    const area = old?.area ?? viewport;
    const fresh = surpriseCandidates(
      data,
      userId,
      normalActivities,
      surprisePublic,
      exploration.filters,
      area,
      eventTime,
    );
    const picked = surpriseCycle.pick(
      JSON.stringify([surpriseContextKey, area.bounds]),
      fresh,
    );
    if (!picked) {
      setSurpriseMessage(
        "Nothing to surprise you with yet. Try broader filters.",
      );
      return;
    }
    setSurpriseMessage("");
    const revision = Math.max(
      (controlCommand?.revision ?? 0) + 1,
      surpriseRevision.current + 1,
    );
    surpriseRevision.current = revision;
    const session = {
      contextKey: surpriseContextKey,
      viewerEpoch,
      area,
      origin: old?.canReturn ? old.origin : viewport,
      picked,
      pending: true,
      revision,
      canReturn: true,
    };
    // Selection protects the real marker immediately; its preview waits for camera settlement.
    if (picked.kind === "activity") chooseBeacon(picked.id, true);
    else choosePublicBeacon(picked.id, true);
    updateSurprise(session);
    if (discoveryRestore.current) discoveryRestore.current.cameraChanged = true;
    setControlCommand({
      kind: "focus",
      coordinates: [picked.coordinate],
      zoom: picked.zoom,
      animate: true,
      durationMs: 450,
      notifySettled: true,
      revision,
    });
  }
  function onSurpriseSettled(revision: number, eventTime: number) {
    const pending = surpriseRef.current;
    if (
      !pending?.pending ||
      pending.revision !== revision ||
      pending.contextKey !== surpriseContextKey ||
      pending.viewerEpoch !== getViewerEpoch()
    )
      return;
    const fresh = surpriseCandidates(
      data,
      userId,
      normalActivities,
      surprisePublic,
      exploration.filters,
      pending.area,
      eventTime,
    ).find((c) => c.id === pending.picked.id && c.kind === pending.picked.kind);
    if (
      !fresh ||
      JSON.stringify(fresh.coordinate) !==
        JSON.stringify(pending.picked.coordinate) ||
      controlCommand?.revision !== revision
    ) {
      cancelSurprise();
      setSurpriseMessage("That Beacon is no longer available. Try again.");
      return;
    }
    updateSurprise({ ...pending, pending: false });
  }
  function backFromSurprise() {
    const current = surpriseRef.current;
    if (
      !current?.canReturn ||
      current.pending ||
      current.contextKey !== surpriseContextKey
    )
      return;
    setSelected(null);
    setPublicSelection(null);
    updateSurprise(null);
    setControlCommand((previous) => ({
      kind: "restore",
      camera: current.origin,
      animate: true,
      durationMs: 450,
      revision: (previous?.revision ?? 0) + 1,
    }));
  }
  const hasVisibleBeacons = visibleActivities.some((activity) =>
    physicalPlaceActivityIds.has(activity.id),
  );
  const hasVisiblePeople = mapLocations.some(
    (row) =>
      !viewport ||
      matchesExplorationArea(
        {
          kind: "viewport",
          label: "Visible area",
          coordinate: viewport.center,
          zoom: viewport.zoom,
          bounds: viewport.bounds,
        },
        row.latitude != null && row.longitude != null
          ? { latitude: row.latitude, longitude: row.longitude }
          : null,
      ),
  );
  useEffect(() => {
    if (
      loading ||
      !publicDiscovery.ready ||
      feedbackAction <= resolvedFeedback.current
    )
      return;
    const timer = setTimeout(() => {
      resolvedFeedback.current = feedbackAction;
      setFeedbackResult(
        !hasVisibleBeacons && !publicMapRows.length ? feedbackAction : 0,
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [
    feedbackAction,
    loading,
    publicDiscovery.ready,
    hasVisibleBeacons,
    publicMapRows.length,
    hasVisiblePeople,
  ]);
  if (
    feedbackResult > dismissedFeedback &&
    (hasVisibleBeacons || publicMapRows.length)
  )
    setDismissedFeedback(feedbackResult);

  const publicPoints = useMemo(() => [
    ...publicMapRows,
    ...(selectedPublic &&
    !publicMapRows.some((r) => r.activity_id === selectedPublic.activity_id) &&
    Date.parse(selectedPublic.ends_at) > now
      ? [selectedPublic]
      : []),
  ].map((row) => ({
    id: `public:${row.activity_id}`,
    publicBeaconId: row.activity_id,
    publicSummary: {
      accepted_seat_count: row.accepted_seat_count,
      viewer_response: row.viewer_response,
      starts_at: row.starts_at,
      ends_at: row.ends_at,
    },
    mapIcon: row.map_icon,
    category: row.category,
    title: row.title,
    latitude: row.coarse_lat!,
    longitude: row.coarse_lng!,
    suggestion: false,
  })), [now, publicMapRows, selectedPublic]);
  const ordinaryPlanningEnabled = !hasContexts && !discoveryActive && !pickMode && !focusInterests && !focusFree &&
    !query && mapAdvancedFilterCount(exploration.filters, selectedCategories) === 0;
  const ordinaryPlanning = useMemo(() => ordinaryPlanningEnabled
    ? ordinaryPlanningPoints(data, userId, now) : [],
  [ordinaryPlanningEnabled, data, userId, now]);
  const selectedIdea = planningPinSelection?.viewer === userId && ordinaryPlanningEnabled &&
    !selected && !person && !selectedPublic && !pulsePlace && !searchOverlayOpen && !clusterActivityIds &&
    !optionsOpen && !advancedFiltersOpen && !contextPoint && mapIsFocused
    ? planningPinSelection?.idea : undefined;
  const generatedIdeas = useMemo(() => restoreIdeas(mapPreferences.ideaPins), [mapPreferences.ideaPins]);
  const [emptyIdeas, setEmptyIdeas] = useState(false);
  function toggleIdeas() {
    if (!viewport || !preferencesReady) return;
    if (generatedIdeas.length || emptyIdeas) {
      setEmptyIdeas(false);
      updateMapPreference({ ideaPins: [] });
      if (planningPinSelection?.idea) setPlanningPinSelection(null);
      return;
    }
    const occupied: Coordinate[] = [...publicPoints, ...ordinaryPlanning];
    for (const p of [...mapLocations, ...safePlaces]) {
      if (p.latitude != null && p.longitude != null)
        occupied.push({ latitude: p.latitude, longitude: p.longitude });
    }
    const { refs, focus } = generateIdeas(viewport, mapSize.width, mapSize.height,
      Math.floor(Math.random() * 1_000_000), occupied);
    setEmptyIdeas(!refs.length);
    if (!refs.length) return;
    updateMapPreference({ ideaPins: refs });
    if (focus) setControlCommand(previous => ({
      kind: "focus", coordinates: [focus], zoom: 11, animate: true, durationMs: 320,
      revision: (previous?.revision ?? 0) + 1,
    }));
  }
  const visibleContextPoints = useMemo<MapContextPoint[]>(() => {
    if (activeContext) return contextPoints;
    const planning = viewport
      ? ordinaryPlanning.filter((point) => coordinateInBounds(point, viewport.bounds))
      : [];
    const suggested = !ordinaryPlanningEnabled || !viewport ? [] : generatedIdeas
      .filter(pin => coordinateInBounds(pin, viewport.bounds) || pin.id === selectedIdea?.id)
      .map(pin => selectedIdea && pin.id === selectedIdea.id ? selectedIdea : { ...pin, showIdeaName: viewport.zoom >= 9 });
    return [...contextPoints, ...publicPoints, ...planning, ...suggested];
  }, [contextPoints, activeContext, publicPoints, ordinaryPlanning, viewport, ordinaryPlanningEnabled,
    generatedIdeas, selectedIdea]);
  const planningPin = planningPinSelection?.viewer === userId
    ? selectedIdea ?? visibleContextPoints.find((point) => point.id === planningPinSelection?.id && point.threadId)
    : undefined;
  const nearbyPlanningPoints = useMemo(() => clusterActivityIds && clusterPersonIds
    ? visibleContextPoints.filter((point) => point.threadId && !point.activityId && clusterPlanningIds.includes(point.id))
    : [], [clusterActivityIds, clusterPersonIds, visibleContextPoints, clusterPlanningIds]);
  useEffect(() => {
    if (!planningPinSelection || planningPin) return;
    const frame = requestAnimationFrame(() => {
      setPlanningPinSelection((current) => current === planningPinSelection ? null : current);
    });
    return () => cancelAnimationFrame(frame);
  }, [planningPinSelection, planningPin]);
  useEffect(() => {
    if (!clusterActivityIds || !clusterPersonIds) return;
    const beaconIds = new Set(activities.map((row) => row.id));
    for (const row of publicDiscovery.rows) beaconIds.add(row.activity_id);
    const locationIds = new Set(mapLocations.map((row) => row.owner_id));
    const beacons = clusterActivityIds.filter((id) => beaconIds.has(id));
    const people = clusterPersonIds.filter((id) => locationIds.has(id));
    if (
      beacons.length === clusterActivityIds.length &&
      people.length === clusterPersonIds.length && nearbyPlanningPoints.length === clusterPlanningIds.length
    )
      return;
    const frame = requestAnimationFrame(() => {
      const hasMembers = beacons.length || people.length || nearbyPlanningPoints.length;
      setClusterActivityIds(hasMembers ? beacons : null);
      setClusterPersonIds(hasMembers ? people : null);
      setClusterPlanningIds(nearbyPlanningPoints.map((point) => point.id));
    });
    return () => cancelAnimationFrame(frame);
  }, [
    activities,
    publicDiscovery.rows,
    mapLocations,
    clusterActivityIds,
    clusterPersonIds,
    clusterPlanningIds,
    nearbyPlanningPoints,
  ]);

  function openIdea(point: MapContextPoint) {
    if (!ordinaryPlanningEnabled || !point.ideaRecipe || !viewport || selectedIdea?.id === point.id) return;
    cancelSurprise();
    clearRouteSelection();
    setPulsePlace(null);
    setContextPoint(null);
    setPlaceSearchOpen(false);
    openPlanningPin(point);
    setControlCommand(previous => ({
      kind: "focus", coordinates: [{ latitude: point.latitude, longitude: point.longitude }],
      zoom: ideaFocusZoom(viewport.zoom), animate: true, durationMs: 320,
      revision: (previous?.revision ?? 0) + 1,
    }));
  }

  function openPlanningPin(point: MapContextPoint) {
    if (pickMode || (!point.ideaRecipe && (!point.threadId || !visibleContextPoints.some((row) => row.id === point.id)))) return;
    closePopovers();
    setSelected(null);
    setPerson(null);
    setPublicSelection(null);
    setDetailTab(null);
    setClusterActivityIds(null);
    setClusterPersonIds(null);
    setClusterPlanningIds([]);
    setPlanningPinSelection({ viewer: userId, id: point.id,
      idea: point.ideaRecipe ? { ...point, showIdeaName: false } : undefined });
    setMapAnchor(null);
  }

  function choosePublicBeacon(id: string, fromSurprise = false) {
    if (!fromSurprise) cancelSurprise();
    if (discoveryRestore.current) {
      discoveryRestore.current.selectionChanged = true;
    }
    closePopovers();
    clearRouteSelection();
    setDetailTab(null);
    setSelected(null);
    setPerson(null);
    setClusterActivityIds(null);
    setClusterPersonIds(null);
    setPulsePlace(null);
    setContextPoint(null);
    setPublicSelection(id);
    setPlaceSearchOpen(false);
  }

  const searchActivityResults = useMemo(() => {
    if (!searchOverlayOpen || !userId) return [];
    const readableIds = new Set(safeActivities.map((activity) => activity.id));
    return discoverBeacons(data, userId, query, now, searchOrigin, personalizedRanking)
      .filter((activity) => readableIds.has(activity.id))
      .slice(0, 5);
  }, [data, now, personalizedRanking, query, safeActivities, searchOrigin, searchOverlayOpen, userId]);
  const searchPeopleResults: Profile[] = useMemo(() => {
    if (!searchOverlayOpen || !snapshotReady || !userId) return [];
    return data.profiles
          .filter(
            (profile) =>
              profile.id !== userId &&
              canViewProfile(data, profile, userId) &&
              matchesSearch(
                query,
                profile.name,
                profile.username,
                profile.bio,
                ...(profile.interests ?? []),
              ),
          )
          .sort(
            (a, b) =>
              Number(friends.has(b.id)) - Number(friends.has(a.id)) ||
              a.name.localeCompare(b.name),
          )
          .slice(0, query ? 5 : 3);
  }, [data, friends, query, searchOverlayOpen, snapshotReady, userId]);
  const [directoryResult, setDirectoryResult] = useState<{
    snapshot: typeof data;
    rows: SocialDirectorySummary[];
    query: string;
    error?: string;
  } | null>(null);
  const [directorySelection, setDirectorySelection] = useState<string | null>(
    null,
  );
  useEffect(() => {
    if (!snapshotReady || (!searchOverlayOpen && !directorySelection)) return;
    let current = true;
    const timer = setTimeout(() => {
      void searchDirectory({ query, pageSize: 20 })
        .then((rows) => {
          if (current) setDirectoryResult({ snapshot: data, rows, query });
        })
        .catch(() => {
          if (current)
            setDirectoryResult({
              snapshot: data,
              rows: [],
              query,
              error: "Communities could not load. Try again.",
            });
        });
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [data, query, searchDirectory, snapshotReady, searchOverlayOpen, directorySelection]);
  const directoryRows =
    directoryResult?.snapshot === data && directoryResult.query === query
      ? directoryResult.rows
      : [];
  const selectedDirectory =
    directoryRows.find(
      (row) => `${row.entity_type}:${row.entity_id}` === directorySelection,
    ) ?? null;
  const communityKind = {
    squad: "Squads",
    space: "Organizations",
    organization: "Networks",
  } as const;
  const searchPlaceResults = useMemo(() => {
    if (!searchOverlayOpen) return [];
    const readableIds = new Set(safeActivities.map((activity) => activity.id));
    return safePlaces.filter(
      (place) =>
        validPhysicalPlace(place) &&
        readableIds.has(place.activity_id) &&
        (!query || matchesSearch(query, place.label)),
    )
    .slice(0, 8);
  }, [query, safeActivities, safePlaces, searchOverlayOpen]);

  const ordinaryPriorities = useMemo(() => userId
    ? deriveMapPointPriorities(
        data,
        userId,
        activities.map((activity) => activity.id),
        showAvatars ? mapLocations.map((location) => location.owner_id) : [],
        now,
        personalizedRanking,
      )
    : {}, [activities, data, mapLocations, now, personalizedRanking, showAvatars, userId]);
  const streetContext = (viewport?.zoom ?? 13) >= 16;
  const clusterPriorities = useMemo(() => {
    const priorities = { ...ordinaryPriorities };
    for (const row of publicMapRows)
      priorities[`beacon:${row.activity_id}`] = {
        tier: Date.parse(row.starts_at) <= now && Date.parse(row.ends_at) > now ? 2 : 6,
      };
    for (const point of contextPoints)
      if (point.activityId) {
        const key = `beacon:${point.activityId}`;
        priorities[key] = {
          ...priorities[key],
          tier: Math.min(priorities[key]?.tier ?? 7, streetContext ? -1 : 1),
          affinity: 10,
        };
      }
    if (selected)
      priorities[`beacon:${selected}`] = {
        ...priorities[`beacon:${selected}`],
        tier: -3,
      };
    if (person)
      priorities[`person:${person}`] = {
        ...priorities[`person:${person}`],
        tier: -3,
      };
    return priorities;
  }, [contextPoints, now, ordinaryPriorities, person, publicMapRows, selected, streetContext]);
  const focusedBeacon = useMemo(() =>
    selected && userId
      ? data.activities.find(
          (activity) =>
            activity.id === selected &&
            canReadBeaconActivity(data, activity, userId),
        )
      : undefined, [data, selected, userId]);
  const markerActivities = useMemo(() => {
    if (planFocus) return EMPTY_LAYER;
    if (threadFocus) return threadFocus.activities;
    return focusedBeacon && !activities.some((activity) => activity.id === selected)
      ? [...activities, focusedBeacon] : activities;
  }, [planFocus, threadFocus, focusedBeacon, activities, selected]);
  const markerLocations = useMemo(() => {
    if (activeContext) return EMPTY_LAYER;
    return selectedPersonLocation &&
      !mapLocations.some((location) => location.id === selectedPersonLocation.id) &&
      strictLocations.some((location) => location.id === selectedPersonLocation.id)
      ? [...mapLocations, selectedPersonLocation] : mapLocations;
  }, [activeContext, selectedPersonLocation, mapLocations, strictLocations]);
  function openCommunity(row: SocialDirectorySummary) {
    setPlaceSearchOpen(false);
    if (row.action !== "joined")
      setDirectorySelection(`${row.entity_type}:${row.entity_id}`);
    else if (row.entity_type === "squad") setSquadPreviewId(row.entity_id);
    else if (row.entity_type === "space") setSpacePreviewId(row.entity_id);
    else setOrganizationPreviewId(row.entity_id);
  }
  const focusedPlace = focusedBeacon
    ? safePlaces.find(
        (place) =>
          place.activity_id === focusedBeacon.id && validPhysicalPlace(place),
      )
    : undefined;
  const focusedCoordinate =
    person &&
    selectedPersonLocation?.latitude != null &&
    selectedPersonLocation.longitude != null
      ? {
          latitude: selectedPersonLocation.latitude,
          longitude: selectedPersonLocation.longitude,
        }
      : focusedPlace
        ? {
            latitude: focusedPlace.latitude!,
            longitude: focusedPlace.longitude!,
          }
        : null;
  const panel = !!selected || !!person;
  const baseExplorationTarget = useMemo(
    () => explorationAreaTarget(exploration.area),
    [exploration.area],
  );
  const explorationTarget = useMemo(
    () =>
      baseExplorationTarget
        ? {
            ...baseExplorationTarget,
            revision: exploration.areaRevision + targetRevision,
          }
        : null,
    [baseExplorationTarget, exploration.areaRevision, targetRevision],
  );
  const activeCategories = selectedCategories;
  const activeFilterCount = mapAdvancedFilterCount(
    exploration.filters,
    activeCategories,
  );

  const activeChips = useMemo<ActiveMapFilterChip[]>(() => {
    const chips: ActiveMapFilterChip[] = [];
    if (focusInterests) chips.push({ key: "focus-interests", label: "My interests" });
    if (focusFree) chips.push({ key: "focus-free", label: "Free friends" });
    if (exploration.filters.onlyFollowing) chips.push({ key: "following", label: "Only Following" });
    const audienceLabel =
      exploration.filters.audience === "Everyone"
        ? ""
        : exploration.filters.audience === "Friends" ||
            exploration.filters.audience === "Public" ||
            exploration.filters.audience === "Squads"
          ? exploration.filters.audience
          : (mapAudiences.find(
              (option) => option.id === exploration.filters.audience,
            )?.label ?? "Group");
    if (audienceLabel) chips.push({ key: "audience", label: audienceLabel });
    if (exploration.filters.friendScope)
      chips.push({ key: "friends", label: friendLabel });
    if (wantsHappeningNow(exploration.filters))
      chips.push({ key: "now", label: "Happening now" });
    if (exploration.filters.time === "Upcoming")
      chips.push({ key: "time", label: exploration.filters.time });
    if (exploration.filters.when && exploration.filters.when !== "Any")
      chips.push({ key: "when", label: exploration.filters.when });
    activeCategories.forEach((category) =>
      chips.push({ key: `category:${category}`, label: category }),
    );
    if (exploration.filters.join && exploration.filters.join !== "Any")
      chips.push({ key: "join", label: exploration.filters.join });
    if (exploration.filters.format && exploration.filters.format !== "Any")
      chips.push({ key: "format", label: exploration.filters.format });
    if (exploration.filters.starredOnly)
      chips.push({ key: "starred", label: "Starred only" });
    if (exploration.filters.planId)
      chips.push({
        key: "plan",
        label:
          planFilterOptions.find(
            (plan) => plan.id === exploration.filters.planId,
          )?.label ?? "Plan",
      });
    chips.push(
      ...contextViews.filter((view) => view.key !== planFocus?.key && !(decisionFocusKind && view.key === threadFocus?.key)).map((view) => ({ key: view.key, label: view.label })),
    );
    if (discoveryActive) chips.unshift({ key: "discovery", label: "Beacons" });
    return chips;
  }, [
    activeCategories,
    focusFree,
    focusInterests,
    discoveryActive,
    exploration.filters,
    mapAudiences,
    planFilterOptions,
    contextViews,
    planFocus?.key,
    decisionFocusKind,
    threadFocus?.key,
    friendLabel,
  ]);

  const recentQueries =
    recentSearchState.viewerId === userId
      ? recentSearchState.queries
      : getRecentMapSearchQueries(userId);

  useEffect(() => {
    if (!userId || data.viewer_id !== userId) return;
    const routeSelection = JSON.stringify([
      userId,
      params.beacon ?? "",
      params.person ?? "",
    ]);
    if (processedRouteSelection.current === routeSelection) return;
    const frame = requestAnimationFrame(() => {
      processedRouteSelection.current = routeSelection;
      const validBeacon =
        !!params.beacon &&
        data.activities.some(
          (activity) =>
            activity.id === params.beacon &&
            canReadBeaconActivity(data, activity, userId),
        );
      const validPerson =
        !!params.person && canViewProfile(data, params.person, userId);
      if (validBeacon || validPerson) {
        setClusterActivityIds(null);
        setClusterPersonIds(null);
        // A deep link may refer to a pin outside the current viewport.
        const place = validBeacon ? safePlacesByActivity.get(params.beacon!) : undefined;
        if (place && validPhysicalPlace(place)) {
          setControlCommand((previous) => ({
            kind: "focus",
            coordinates: [{ latitude: place.latitude!, longitude: place.longitude! }],
            zoom: 16,
            revision: (previous?.revision ?? 0) + 1,
          }));
        }
        setSelected(validBeacon ? params.beacon! : null);
        setPerson(validPerson ? params.person! : null);
      } else {
        const stale: { beacon?: undefined; person?: undefined } = {};
        if (params.beacon) stale.beacon = undefined;
        if (params.person) stale.person = undefined;
        if (Object.keys(stale).length) router.setParams(stale);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [data, params.beacon, params.person, routeSelectedPersonLocation, safePlacesByActivity, userId]);

  useFocusEffect(
    useCallback(() => {
      if (!snapshotReady || !userId) return;
      if (
        selected &&
        !data.activities.some(
          (activity) =>
            activity.id === selected &&
            canReadBeaconActivity(data, activity, userId),
        )
      ) {
        setSelected(null);
        router.setParams({ beacon: undefined });
      }
      if (person && !canViewProfile(data, person, userId)) {
        setPerson(null);
        router.setParams({ person: undefined });
      }
    }, [data, person, selected, snapshotReady, userId, setSelected, setPerson]),
  );

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setClusterActivityIds(null);
      setClusterPersonIds(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [
    exploration.query,
    exploration.filters,
    selectedCategories,
    exploration.areaRevision,
  ]);

  function rememberSearch(value: string) {
    const next = rememberMapSearchQuery(value, userId);
    setRecentSearchState({ viewerId: userId, queries: next });
  }

  function chooseBeacon(id: string, fromSurprise = false, zoom: number | null = viewport?.zoom ?? 16) {
    setPlanningPinSelection(null);
    if (!fromSurprise) cancelSurprise();
    if (discoveryRestore.current) {
      discoveryRestore.current.selectionChanged = true;
    }
    closePopovers();
    setDetailTab(null);
    setPublicSelection(null);
    if (
      !userId ||
      !data.activities.some(
        (activity) =>
          activity.id === id && canReadBeaconActivity(data, activity, userId),
      )
    )
      return;
    uiHaptics.light();
    if (!demo) void recordRewardDiscovery(userId, "map", id).catch(() => {});
    setPulsePlace(null);
    setContextPoint(null);
    clearRouteSelection();
    setClusterActivityIds(null);
    setClusterPersonIds(null);
    setSelected(id);
    setPerson(null);
    if (!fromSurprise && zoom !== null) {
      const place = safePlaces.find((row) => row.activity_id === id && validPhysicalPlace(row));
      if (place) setControlCommand((previous) => ({
        kind: "focus",
        coordinates: [{ latitude: place.latitude!, longitude: place.longitude! }],
        zoom,
        revision: (previous?.revision ?? 0) + 1,
      }));
    }
    setPlaceSearchOpen(false);
    setPickMode(false);
    setSelectedPlace(null);
  }

  function choosePerson(id: string) {
    cancelSurprise();
    if (discoveryRestore.current) {
      discoveryRestore.current.selectionChanged = true;
    }
    setCompassSheetOpen(false);
    if (
      !userId ||
      data.viewer_id !== userId ||
      !canViewProfile(data, id, userId)
    )
      return;
    uiHaptics.light();
    setDetailTab(null);
    setPublicSelection(null);
    setPulsePlace(null);
    setContextPoint(null);
    clearRouteSelection();
    setClusterActivityIds(null);
    setClusterPersonIds(null);
    setPerson(id);
    setSelected(null);
    setPlaceSearchOpen(false);
  }

  const startPickingLocation = useCallback(() => {
    if (!pickRestore.current)
      pickRestore.current = { viewer: userId, query: exploration.query };
    creationLocationContext.current = {};
    setLocationPickError("");
    setPickingDraft(false);
    closePopovers();
    setSurprise(null);
    surpriseRef.current = null;
    setPulseSelection(null);
    setMapAnchor(null);
    setSelectedPlace(null);
    setPickMode(true);
    setPlaceSearchOpen(false);
  }, [
    userId,
    exploration.query,
    closePopovers,
    setSelectedPlace,
    setMapAnchor,
    setPulseSelection,
  ]);

  function finishPicking() {
    Keyboard.dismiss();
    setAskGroupViewerKey(null);
    const previous = pickRestore.current;
    pickRestore.current = null;
    creationLocationContext.current = {};
    setSelectedPlace(null);
    setPickMode(false);
    setPickingDraft(false);
    setPlaceSearchOpen(false);
    setPulsePlace(null);
    if (previous?.viewer === userId) exploration.setQuery(previous.query);
  }

  function cancelPicking() {
    const context = creationLocationContext.current;
    const returnParams = finishCreationLocationPick(
      userId,
      context.planSession,
    );
    finishPicking();
    if (returnParams)
      router.dismissTo({ pathname: returnParams.planningLocationToken ? "/planning/create" : "/create", params: returnParams });
  }

  useEffect(() => {
    if (!pickMode) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      cancelPicking();
      return true;
    });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelPicking();
      }
    };
    if (Platform.OS === "web") document.addEventListener("keydown", escape);
    return () => {
      back.remove();
      if (Platform.OS === "web")
        document.removeEventListener("keydown", escape);
    };
  });
  useEffect(() => {
    if (pickRestore.current && pickRestore.current.viewer !== userId) {
      pickRestore.current = null;
      creationLocationContext.current = {};
      setPickMode(false);
      setPickingDraft(false);
      setSelectedPlace(null);
      setPlaceSearchOpen(false);
    }
  }, [userId]);

  useEffect(() => {
    if (params.pickLocation !== "yes") return;
    const frame = requestAnimationFrame(() => {
      startPickingLocation();
      setLocationPickError("");
      const context = creationHandoffParams(params);
      creationLocationContext.current = context;
      setPickingDraft(context.locationPicker === "editor");
      if (context.latitude && context.longitude) {
        setSelectedPlace({
          latitude: Number(context.latitude),
          longitude: Number(context.longitude),
          label:
            context.placeLabel ||
            (Platform.OS !== "web" ? "Pinned location" : "Pinned map location"),
        });
      } else if (context.locationPicker === "editor") setSelectedPlace(null);
      router.setParams({
        pickLocation: undefined,
        locationPicker: undefined,
        planSession: undefined,
        inviteeIds: undefined,
        statusSourceId: undefined,
        startsAt: undefined,
        fromMap: undefined,
        latitude: undefined,
        longitude: undefined,
        placeLabel: undefined,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [params, startPickingLocation]);

  function exploreSavedPlace(place: ActivityPlace) {
    if (pickMode && validPhysicalPlace(place)) {
      const knownPlace =
        savedPulsePlace(place) ??
        areaPulsePlace(place.latitude, place.longitude);
      setSelectedPlace({
        latitude: place.latitude,
        longitude: place.longitude,
        label: place.label,
        knownPlace: pickingDraft ? undefined : knownPlace,
        source: "search",
        phase: "menu",
      });
      if (!pickingDraft) setPulsePlace(knownPlace);
      setPlaceSearchOpen(false);
      return;
    }
    if (discoveryRestore.current) discoveryRestore.current.cameraChanged = true;
    if (!validPhysicalPlace(place)) return;
    clearRouteSelection();
    setClusterActivityIds(null);
    setClusterPersonIds(null);
    setSelected(null);
    setPerson(null);
    setPickMode(false);
    setSelectedPlace(null);
    exploration.setQuery("");
    exploration.setArea({
      kind: "place",
      label: place.label,
      coordinate: { latitude: place.latitude, longitude: place.longitude },
      zoom: 16,
      source: "saved",
    });
    const saved = savedPulsePlace(place);
    if (saved) {
      const summary = pulse.summaries.find(
        (item) => item.placeKey === saved.placeKey,
      );
      choosePulsePlace(
        summary
          ? { ...saved, placeKey: summary.placeKey, category: summary.category }
          : saved,
      );
    }
    setPlaceSearchOpen(false);
    setCompassSheetOpen(false);
  }

  function exploreWorldPlace(place: WorldwidePlace) {
    if (pickMode && isValidCoordinate(place.coordinate)) {
      Keyboard.dismiss();
      const knownPlace: PulsePlace = {
        placeKey: place.id,
        name: place.label,
        lat: place.coordinate.latitude,
        lng: place.coordinate.longitude,
        category: classifyPlaceCategory(
          place.primaryType ? [place.primaryType] : [],
        ),
      };
      setSelectedPlace({
        ...place.coordinate,
        label: place.label,
        source: "search",
        phase: "menu",
        knownPlace,
      });
      if (!pickingDraft) setPulsePlace(knownPlace);
      setPlaceSearchOpen(false);
      setControlCommand((previous) => ({
        kind: "focus",
        coordinates: [place.coordinate],
        revision: (previous?.revision ?? 0) + 1,
      }));
      return;
    }
    if (discoveryRestore.current) discoveryRestore.current.cameraChanged = true;
    if (!isValidCoordinate(place.coordinate)) return;
    clearRouteSelection();
    setClusterActivityIds(null);
    setClusterPersonIds(null);
    setSelected(null);
    setPerson(null);
    setPickMode(false);
    setSelectedPlace(null);
    exploration.setQuery("");
    const isCity = [
      "locality",
      "administrative_area_level_1",
      "administrative_area_level_2",
      "country",
    ].includes(place.primaryType ?? "");
    setPublicSelection(null);
    exploration.setArea({
      kind: "place",
      label: place.label,
      coordinate: place.coordinate,
      zoom: isCity ? 12 : 16,
      source: place.id.startsWith("demo-city:")
        ? "demo"
        : Platform.OS === "android"
          ? "google"
          : "osm",
      attributions: place.attributions,
    });
    if (!isCity)
      choosePulsePlace({
        placeKey: place.id,
        name: place.label,
        lat: place.coordinate.latitude,
        lng: place.coordinate.longitude,
        category: classifyPlaceCategory(
          place.primaryType ? [place.primaryType] : [],
        ),
      });
    setPlaceSearchOpen(false);
    if (isCity) setPulsePlace(null);
    setCompassSheetOpen(false);
  }

  function handleViewportChange(next: MapViewport, userMoved = true, initial = false) {
    setViewport(previous => previous &&
      previous.zoom === next.zoom &&
      previous.center.latitude === next.center.latitude &&
      previous.center.longitude === next.center.longitude &&
      previous.bounds.north === next.bounds.north && previous.bounds.south === next.bounds.south &&
      previous.bounds.west === next.bounds.west && previous.bounds.east === next.bounds.east
      ? previous : next);
    if (initial) return;
    // A programmatic zoom can emit gesture events. Keep the preview tied to
    // the pin until a pan actually takes it out of view.
    if (userMoved && emptyIdeas) setEmptyIdeas(false);
    if (userMoved && selectedIdea && !coordinateInBounds(selectedIdea, next.bounds))
      setPlanningPinSelection(null);
    if (userMoved) {
      cancelSurprise();
      surpriseCycle.reset();
    }
    // Placement follows a geographic point, never the camera center.
    if (pickMode) return;
    if (discoveryActive && userMoved && discoveryRestore.current)
      discoveryRestore.current.cameraChanged = true;
    if (preferencesReady && !planFocus && !decisionFocusKind && (!discoveryActive || userMoved))
      void writeMapDevicePreferences({ camera: next }).catch(() => {});
  }

  function resetFilters() {
    if (discoveryRestore.current && selectedCategories.length)
      discoveryRestore.current.categoriesChanged = true;
    exploration.setFilters(resetDiscoveryFilters());
  }

  const focusContext = useCallback(
    (filter: MapContextFilter) => {
      const view = resolveMapContext(data, userId, filter);
      if (!view) return;
      const entryCamera = viewport ?? mapPreferences.camera ?? null;
      if (!contextViews.length) previousContextCamera.current = entryCamera;
      if (filter.kind === "thread" && data.planning_threads.some((thread) => thread.id === filter.id && (thread.kind === "vote" || thread.kind === "draw"))) {
        if (!contextViews.length) previousDecisionCamera.current.clear();
        if (previousDecisionCamera.current.get(view.key)?.viewerKey !== viewerKey)
          previousDecisionCamera.current.set(view.key, { viewerKey, camera: entryCamera });
      }
      if (filter.kind === "plan" && !planFocus)
        previousPlanState.current = {
          viewerKey,
          camera: entryCamera,
          selected,
          person,
          detail: detailTab,
        };
      clearRouteSelection();
      setSelected(null);
      setPerson(null);
      setDetailTab(null);
      setClusterActivityIds(null);
      setClusterPersonIds(null);
      setContextState((current) => ({
        viewerId: userId,
        viewerKey,
        filters: [
          ...(current.viewerKey === viewerKey
            ? current.filters.filter(
                (item) =>
                  mapContextKey(item) !== view.key &&
                  (filter.kind !== "plan" || item.kind !== "plan"),
              )
            : []),
          filter,
        ],
      }));
      if (view.points.length)
        setControlCommand((previous) => ({
          kind: mapContextCameraKind(view.points),
          coordinates: view.points,
          revision: (previous?.revision ?? 0) + 1,
        }));
    },
    [
      data,
      userId,
      contextViews.length,
      planFocus,
      viewerKey,
      selected,
      person,
      detailTab,
      viewport,
      mapPreferences.camera,
      clearRouteSelection,
      setSelected,
      setPerson,
      setDetailTab,
      setClusterActivityIds,
      setClusterPersonIds,
      setContextState,
      setControlCommand,
    ],
  );

  useEffect(() => {
    if (!params.mapPlan && !params.mapThread) return;
    if (!snapshotReady || !preferencesReady) return;
    const frame = requestAnimationFrame(() => {
      if (params.mapPlan) focusContext({ kind: "plan", id: params.mapPlan });
      if (params.mapThread)
        focusContext({ kind: "thread", id: params.mapThread });
      router.setParams({ mapPlan: undefined, mapThread: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [params.mapPlan, params.mapThread, snapshotReady, preferencesReady, focusContext]);

  useEffect(() => {
    if (discoveryRestore.current?.viewerId !== userId)
      discoveryRestore.current = null;
    if (params.mapDiscovery !== "yes" || !snapshotReady || !userId) return;
    const frame = requestAnimationFrame(() => {
      if (!discoveryRestore.current) {
        discoveryRestore.current = {
          viewerId: userId,
          camera: viewport,
          categories: selectedCategories,
          selected,
          person,
          squad: squadPreviewId,
          detail: detailTab,
          cameraChanged: false,
          categoriesChanged: false,
          selectionChanged: false,
        };
        const categories =
          exploration.filters.categories ??
          (exploration.filters.category === "All categories"
            ? []
            : [exploration.filters.category]);
        setSelectedCategories(categories);
        setSelected(null);
        setPerson(null);
        setSquadPreviewId(null);
        setDetailTab(null);
        setClusterActivityIds(null);
        setClusterPersonIds(null);
        if (!exploration.area) {
          const ids = new Set(
            ["Active", "Upcoming"]
              .flatMap((period) =>
                discoveryActivities(
                  data,
                  userId,
                  now,
                  period as "Active" | "Upcoming",
                  exploration.query,
                  exploration.filters,
                  exploration.area,
                ),
              )
              .map((row) => row.id),
          );
          const coordinates = safePlaces
            .filter(
              (place) =>
                ids.has(place.activity_id) && validPhysicalPlace(place),
            )
            .map((place) => ({
              latitude: place.latitude!,
              longitude: place.longitude!,
            }));
          if (coordinates.length)
            setControlCommand((previous) => ({
              kind: "fit",
              coordinates,
              revision: (previous?.revision ?? 0) + 1,
            }));
        }
      }
      setDiscoveryViewer(userId);
      router.setParams({ mapDiscovery: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [
    params.mapDiscovery,
    snapshotReady,
    userId,
    viewport,
    selectedCategories,
    setSelectedCategories,
    selected,
    person,
    squadPreviewId,
    detailTab,
    exploration.area,
    exploration.filters,
    exploration.query,
    data,
    now,
    safePlaces,
  ]);

  function clearDiscovery() {
    const original = discoveryRestore.current;
    if (original?.viewerId === userId) {
      if (!original.categoriesChanged)
        setSelectedCategories(original.categories);
      if (!original.selectionChanged) {
        setSelected(original.selected);
        setPerson(original.person);
        setSquadPreviewId(original.squad);
        setDetailTab(original.detail);
      }
      if (original.camera && !original.cameraChanged)
        setControlCommand((previous) => ({
          kind: "restore",
          camera: original.camera!,
          revision: (previous?.revision ?? 0) + 1,
        }));
    }
    discoveryRestore.current = null;
    setDiscoveryViewer(null);
  }

  function clearContexts(key?: string) {
    const remaining = contextViews.filter((view) => key && view.key !== key);
    if (key && key === threadFocus?.key && decisionFocusKind) {
      const saved = previousDecisionCamera.current.get(key);
      if (remaining.length && saved?.viewerKey === viewerKey && saved.camera) {
        const camera = saved.camera;
        setControlCommand((previous) => ({ kind: "restore", camera, revision: (previous?.revision ?? 0) + 1 }));
      }
      previousDecisionCamera.current.delete(key);
    }
    if (!key) previousDecisionCamera.current.clear();
    if (planFocus && (!key || key === planFocus.key)) {
      const saved = previousPlanState.current;
      if (saved?.viewerKey === viewerKey) {
        if (saved.camera)
          setControlCommand((previous) => ({
            kind: "restore",
            camera: saved.camera!,
            revision: (previous?.revision ?? 0) + 1,
          }));
        const valid =
          saved.selected &&
          data.activities.some(
            (activity) =>
              activity.id === saved.selected &&
              canReadBeaconActivity(data, activity, userId!),
          );
        setSelected(valid ? saved.selected : null);
        setDetailTab(valid ? saved.detail : null);
        setPerson(
          saved.person &&
            mapLocations.some((row) => row.owner_id === saved.person)
            ? saved.person
            : null,
        );
      }
      previousPlanState.current = null;
      if (!remaining.length) previousContextCamera.current = null;
    }
    if (!remaining.length && previousContextCamera.current) {
      const camera = previousContextCamera.current;
      setControlCommand((previous) => ({
        kind: "restore",
        camera,
        revision: (previous?.revision ?? 0) + 1,
      }));
      previousContextCamera.current = null;
    }
    if (
      !(planFocus && (!key || key === planFocus.key)) &&
      selected &&
      !normalActivities.some((activity) => activity.id === selected) &&
      !remaining.some((view) =>
        view.activities.some((activity) => activity.id === selected),
      )
    ) {
      setSelected(null);
      setDetailTab(null);
    }
    setContextState((current) => ({
      ...current,
      filters: key
        ? current.filters.filter((filter) => mapContextKey(filter) !== key)
        : [],
    }));
  }

  function removeActiveChip(key: string) {
    if (key === "focus-free") return setFreeFocusViewer(null);
    if (key === "focus-interests") return setInterestFocusViewer(null);
    if (key === "discovery") {
      clearDiscovery();
      return;
    }
    if (key.startsWith("context:")) {
      clearContexts(key);
      return;
    }
    if (key.startsWith("category:")) {
      const category = key.slice("category:".length) as Category;
      const next = activeCategories.filter((value) => value !== category);
      setSelectedCategories(next);
      return;
    }
    const changes: Record<string, unknown> = {
      friendScope: key === "friends" ? null : exploration.filters.friendScope,
      happeningNow: key === "now" ? false : exploration.filters.happeningNow,
      audience: key === "audience" ? "Everyone" : exploration.filters.audience,
      time: key === "time" ? "All" : exploration.filters.time,
      when: key === "when" ? "Any" : exploration.filters.when,
      join: key === "join" ? "Any" : exploration.filters.join,
      format: key === "format" ? "Any" : exploration.filters.format,
      planId: key === "plan" ? null : exploration.filters.planId,
      onlyFollowing: key === "following" ? false : exploration.filters.onlyFollowing,
      starredOnly: key === "starred" ? false : exploration.filters.starredOnly,
      category: "All categories",
    };
    exploration.setFilters({
      ...exploration.filters,
      ...changes,
    } as typeof exploration.filters);
  }

  function chooseQuickFilter(filter: MapQuickFilter) {
    closePopovers();
    if (filter === "All") {
      setFreeFocusViewer(null);
      setInterestFocusViewer(null);
      if (exploration.filters.friendScope)
        setLastFriendScope(exploration.filters.friendScope);
      if (discoveryRestore.current && selectedCategories.length)
        discoveryRestore.current.categoriesChanged = true;
      exploration.setFilters(clearQuickDiscoveryFilters(exploration.filters));
      return;
    }
    if (filter === "Now") {
      exploration.setFilters({
        ...exploration.filters,
        happeningNow: !wantsHappeningNow(exploration.filters),
      });
      return;
    }
    if (exploration.filters.friendScope) {
      setLastFriendScope(exploration.filters.friendScope);
      exploration.setFilters({ ...exploration.filters, friendScope: null });
    } else
      exploration.setFilters({
        ...exploration.filters,
        friendScope: friendChoices.some(
          (choice) => choice.id === lastFriendScope,
        )
          ? lastFriendScope
          : "friends",
      });
  }

  async function handleUseMyLocation() {
    if (discoveryRestore.current) discoveryRestore.current.cameraChanged = true;
    if (compassBusy) return;
    setCompassBusy(true);
    setCompassMessage("");
    try {
      if (demo) {
        exploration.setArea({
          kind: "near-me",
          label: "Near me",
          coordinate: { latitude: 41.884, longitude: -87.632 },
          zoom: 13,
        });
        setCompassSheetOpen(false);
        return;
      }
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setCompassMessage(
          "Location permission is off. You can enable it in Settings, or keep exploring anywhere.",
        );
        return;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coordinate = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };
      if (!isValidCoordinate(coordinate))
        throw new Error("The device returned an invalid location.");
      exploration.setArea({
        kind: "near-me",
        label: "Near me",
        coordinate,
        zoom: 13,
      });
      setCompassMessage("");
      setCompassSheetOpen(false);
    } catch (failure) {
      setCompassMessage(
        failure instanceof Error
          ? failure.message
          : "Could not find your current location.",
      );
    } finally {
      setCompassBusy(false);
    }
  }

  function openSettings() {
    if (Platform.OS === "web") return;
    void Linking.openSettings().catch(() =>
      setCompassMessage("Open your device Settings to allow location access."),
    );
  }

  function searchSubmit(value: string) {
    setFeedbackAction((value) => value + 1);
    const next = value.trim().replace(/\s+/g, " ");
    if (next) rememberSearch(next);
    exploration.setQuery(next);
    setPlaceSearchOpen(!!next || placeSearchOpen);
  }

  function chooseRecent(queryValue: string) {
    exploration.setQuery(queryValue);
    setPlaceSearchOpen(true);
    setCompassSheetOpen(false);
  }

  function openActivityDetails(id: string, tab: MapBeaconFeature = "overview") {
    if (
      !userId ||
      data.viewer_id !== userId ||
      !data.activities.some(
        (activity) =>
          activity.id === id && canReadBeaconActivity(data, activity, userId),
      )
    )
      return;
    setSelected(id);
    setPerson(null);
    if (Platform.OS !== "web" && tab === "chat") {
      router.push({ pathname: "/activity/[id]/chat", params: { id } });
      return;
    }
    if (tab === "overview") {
      setDetailTab(null);
      router.push({ pathname: "/activity/[id]", params: { id, from: "map" } });
      return;
    }
    setDetailTab(tab);
  }

  function openActivityPeopleDetails(id: string) {
    const activity = data.activities.find((row) => row.id === id);
    if (
      !userId ||
      data.viewer_id !== userId ||
      !activity ||
      !canReadBeaconActivity(data, activity, userId)
    )
      return;
    setSelected(id);
    setPerson(null);
    router.push({
      pathname: "/activity/[id]",
      params: {
        id,
        from: "map",
        ...(canUseBeaconModules(data, activity, userId)
          ? { tab: "people" }
          : {}),
      },
    });
  }

  function confirmPickedLocation() {
    if (!selectedPlace || !isValidCoordinate(selectedPlace)) return;
    const context = creationLocationContext.current;
    if (context.locationPicker === "editor") {
      const returnParams = finishCreationLocationPick(
        userId,
        context.planSession,
        selectedPlace,
      );
      if (!returnParams) {
        setLocationPickError(
          "This editor is no longer available. Cancel and reopen your draft.",
        );
        return;
      }
      finishPicking();
      router.dismissTo({ pathname: returnParams.planningLocationToken ? "/planning/create" : "/create", params: returnParams });
    }
  }

  function createAtPickedLocation(kind: "beacon" | (typeof planningCreationModes)[number]["kind"]) {
    if (
      !selectedPlace ||
      !selectedPlaceReadable ||
      !isValidCoordinate(selectedPlace) ||
      pickRestore.current?.viewer !== userId
    )
      return;
    const location = {
      fromMap: "yes",
      latitude: String(selectedPlace.latitude),
      longitude: String(selectedPlace.longitude),
      placeLabel: selectedPlace.label,
    };
    finishPicking();
    if (kind !== "beacon")
      router.push({
        pathname: "/planning/create",
        params: { ...location, kind, sessionId: randomUUID() },
      });
    else router.push({ pathname: "/create", params: location });
  }

  const happeningHereRows = pulsePlace
    ? safePlaces
        .filter(
          (place) =>
            validPhysicalPlace(place) &&
            nearPulsePlace(pulsePlace, {
              lat: place.latitude,
              lng: place.longitude,
            }),
        )
        .flatMap((place) => {
          const activity = safeActivities.find(
            (item) => item.id === place.activity_id,
          );
          return activity
            ? [
                <Pressable
                  key={activity.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${activity.title} Beacon`}
                  onPress={() => chooseBeacon(activity.id)}
                  style={{
                    minHeight: 52,
                    padding: 10,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.line,
                  }}
                >
                  <Text style={styles.body}>{activity.title}</Text>
                </Pressable>,
              ]
            : [];
        })
    : [];
  const headerTop = insets.top + 7;
  const mapBottomClearance = tabBarClearance(insets.bottom) + 12;
  const placeMenuHeight = Math.min(
    244,
    Math.max(
      100,
      Math.max(
        (mapAnchor?.y ?? mapSize.height / 2) - headerTop - 48,
        mapSize.height -
          mapBottomClearance -
          (mapAnchor?.y ?? mapSize.height / 2) -
          48,
      ),
    ),
  );
  // An expanded sheet leaves only its exposed map available for floating controls.
  const controlsTop = headerTop + headerHeight + (planFocus ? 8 : -32);
  const availableControlHeight = Math.max(
    0,
    (detailTab
      ? (sheetMapHeight ?? mapSize.height * 0.3)
      : mapSize.height - mapBottomClearance) -
      controlsTop -
      8,
  );
  const controlsVisible = availableControlHeight >= 44;
  const displayControlVisible = availableControlHeight >= 98;
  const weatherControlVisible =
    weather.visible && availableControlHeight >= 152;
  const beaconPreviewOpen =
    (!!selectedPublic && !person && !selected) ||
    (!!selected && !person && !detailTab);
  const activeAreaTarget = explorationTarget;
  const activeSearchVisible = searchOverlayOpen;
  const shareIndicator = (
    <View
      pointerEvents="box-none"
      style={{ flexDirection: "row", alignItems: "center", gap: 7 }}
    >
      <SonarSharingIndicator onOpen={()=>{closePopovers();router.push("/location")}}/>
    </View>
  );
  function selectMyBeacon(id: string) {
    const activity = data.activities.find((row) => row.id === id);
    if (!activity || !userId || !canReadBeaconActivity(data, activity, userId))
      return;
    setMyBeaconsOpen(false);
    const place = safePlaces.find(
      (row) => row.activity_id === id && validPhysicalPlace(row),
    );
    if (!place) {
      router.push({ pathname: "/activity/[id]", params: { id } });
      return;
    }
    if (!activities.some((row) => row.id === id))
      focusContext({ kind: "beacon", id });
    chooseBeacon(id, false, 16);
  }
  const renderCompassActions = () => (
    <>
      <MapNavigationRow
        label="My Beacons"
        icon={Radio}
        onPress={() => {
          closePopovers();
          if (!userId) { requestSignIn(); return; }
          setMyBeaconsOpen(true);
        }}
      />
      <MapNavigationRow
        label="Center on Me"
        icon={LocateFixed}
        disabled={compassBusy}
        onPress={() => void handleUseMyLocation()}
      />
      <MapNavigationRow
        label="Return to Overview"
        icon={Maximize}
        onPress={() => {
          closePopovers();
          if (discoveryRestore.current)
            discoveryRestore.current.cameraChanged = true;
          setControlCommand((previous) => ({
            kind: "fit",
            revision: (previous?.revision ?? 0) + 1,
          }));
        }}
      />
      <MapNavigationRow
        label="Explore Everywhere"
        icon={Globe2}
        onPress={() => {
          exploration.setArea(null);
          closePopovers();
          if (discoveryRestore.current)
            discoveryRestore.current.cameraChanged = true;
          setControlCommand((previous) => ({
            kind: "fit",
            revision: (previous?.revision ?? 0) + 1,
          }));
        }}
      />
      {compassBusy && <ActivityIndicator size="small" color={colors.green} />}
      {compassMessage ? (
        <>
          <Text style={styles.muted}>{compassMessage}</Text>
          <MapNavigationRow
            label="Open Settings"
            icon={Settings2}
            onPress={openSettings}
          />
        </>
      ) : null}
    </>
  );

  return (
    <BeaconCommunitiesProvider
      rows={beaconCommunities.rows}
      onRefresh={beaconCommunities.refresh}
    >
      <KeyboardAvoidingView
        testID="full-map-screen"
        onLayout={(event) => {
          const { width: nextWidth, height: nextHeight } =
            event.nativeEvent.layout;
          setMapSize((current) =>
            current.width === nextWidth && current.height === nextHeight
              ? current
              : { width: nextWidth, height: nextHeight },
          );
        }}
        style={{ flex: 1, backgroundColor: colors.bg }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {preferencesReady ? (
          <BeaconMap
            friendsProminent={
              !!exploration.filters.friendScope ||
              exploration.filters.audience === "Friends"
            }
            fullScreen
            contextPoints={visibleContextPoints}
            selectedPlanningPointId={planningPin?.id}
            contextPaths={contextPaths}
            onContextPoint={(point) => {
              if (pickMode) return;
              if (point.ideaRecipe) {
                openIdea(point);
                return;
              }
              if (point.publicBeaconId) {
                choosePublicBeacon(point.publicBeaconId);
                return;
              }
              if (point.activityId) chooseBeacon(point.activityId);
              else if (point.threadId) openPlanningPin(point);
            }}
            calm={calm}
            pulseSummaries={
              !planFocus && mapPreferences.liveUpdates ? pulse.summaries : EMPTY_LAYER
            }
            pulsePlaces={planFocus ? EMPTY_LAYER : knownPulsePlaces}
            pulsePopToken={pulsePopToken}
            pulsePopPlaceKey={pulsePopPlaceKey}
            onPlace={choosePulsePlace}
            onGestureChange={(active) => {
              gestureChanged(active);
              if (active) {
                cancelSurprise();
                surpriseCycle.reset();
              }
            }}
            onLongPress={(touch) => {
              if (
                (pickMode &&
                  (pickingDraft || selectedPlace?.phase === "placement")) ||
                !isValidCoordinate(touch.coordinate) ||
                !Number.isFinite(touch.point.x) ||
                !Number.isFinite(touch.point.y)
              )
                return;
              choosePulsePlace(
                areaPulsePlace(
                  touch.coordinate.latitude,
                  touch.coordinate.longitude,
                ),
              );
              setSelectedPlace({
                ...touch.coordinate,
                label: "Pinned location",
                source: "hold",
                phase: "menu",
              });
              uiHaptics.light();
            }}
            hideControls
            viewportInsets={{
              top: insets.top + headerHeight + 16,
              right: 68,
              bottom: mapBottomClearance,
              left: 12,
            }}
            previewHeight={
              !pickMode && person
                ? mapTooltip.maxHeight
                : !pickMode && selected && !detailTab
                  ? mapTooltip.beaconMaxHeight
                : undefined
            }
            focused={focusedCoordinate}
            anchorCoordinate={
              pickMode
                ? selectedPlaceReadable
                  ? selectedPlace
                  : null
                : planningPin ?? (selectedPublic
                  ? {
                      latitude: selectedPublic.coarse_lat!,
                      longitude: selectedPublic.coarse_lng!,
                    }
                  : clusterActivityIds
                    ? clusterCenter
                    : focusedCoordinate)
            }
            onAnchor={setMapAnchor}
            activities={markerActivities}
            availabilityActivities={discoveryActive || activeContext ? EMPTY_LAYER : availabilityActivities}
            places={safePlaces}
            locations={markerLocations}
            profiles={data.profiles}
            clusterPriorities={clusterPriorities}
            areaName={
              exploration.area?.kind === "place"
                ? exploration.area.label
                : undefined
            }
            selectedActivityId={selected}
            selectedPublicBeaconId={publicSelection}
            selectedPersonId={person}
            focusBackground={pickMode || planFocus ? undefined : focusBackground}
            onPick={
              pickMode &&
              (pickingDraft ||
                !selectedPlace ||
                selectedPlace.phase === "placement")
                ? (latitude, longitude) => {
                    if (!isValidCoordinate({ latitude, longitude })) return;
                    setLocationPickError("");
                    setMapAnchor(null);
                    setSelectedPlace({
                      latitude,
                      longitude,
                      label: "Pinned location",
                      source: "button",
                      phase: "menu",
                    });
                    if (!pickingDraft)
                      setPulsePlace(areaPulsePlace(latitude, longitude));
                  }
                : undefined
            }
            selected={
              pickMode
                ? selectedPlaceReadable
                  ? selectedPlace
                  : null
                : contextPoint
            }
            selectionIsTemporary={pickMode || !!contextPoint}
            onActivity={(id) => chooseBeacon(id, false, null)}
            onPerson={choosePerson}
            clusterPersonCount={countClusterPeople}
            onCluster={(nextCluster, anchor, section) => {
              if (pickMode) return;
              setMapAnchor(anchor ?? null);
              setClusterSelectionId(nextCluster.id);
              setClusterCenter({
                latitude: nextCluster.latitude,
                longitude: nextCluster.longitude,
              });
              setClusterCoordinates(
                nextCluster.members.map((row) => ({
                  latitude: row.latitude,
                  longitude: row.longitude,
                })),
              );
              uiHaptics.light();
              clearRouteSelection();
              setDetailTab(null);
              setPublicSelection(null);
              setPulsePlace(null);
              setContextPoint(null);
              setSelected(null);
              setPerson(null);
              setPlanningPinSelection(null);
              const readableBeacons = new Set(activities.map((activity) => activity.id));
              if (focusedBeacon) readableBeacons.add(focusedBeacon.id);
              for (const row of publicMapRows) readableBeacons.add(row.activity_id);
              const readableLocations = new Set(mapLocations.map((location) => location.owner_id));
              const peopleById = new Map(data.profiles.map((profile) => [profile.id, profile]));
              const memberIds = nextCluster.members
                .filter((member) => member.kind === "beacon")
                .map((member) => member.id.slice("beacon:".length))
                .filter((id) => readableBeacons.has(id));
              const peopleIds = nextCluster.members
                .filter((member) => member.kind === "person")
                .map((member) => member.id.slice("person:".length))
                .filter((id) => {
                  const profile = peopleById.get(id);
                  return !!userId && readableLocations.has(id) &&
                    !!profile && canViewProfile(data, profile, userId);
                });
              const planningIds = nextCluster.members.filter((member) => member.kind === "planning" &&
                visibleContextPoints.some((point) => point.id === member.id && point.threadId)).map((member) => member.id);
              setClusterPlanningIds(planningIds);
              if (memberIds.length || peopleIds.length || planningIds.length) {
                setClusterSection(
                  section ?? (memberIds.length ? "Beacons" : planningIds.length ? "Planning" : "Friends"),
                );
                setClusterActivityIds(memberIds);
                setClusterPersonIds(peopleIds);
              } else {
                setClusterActivityIds(null);
                setClusterPersonIds(null);
              }
            }}
            onMapTap={() => {
              setPlanningPinSelection(null);
              if (pickMode) {
                if (!pickingDraft && selectedPlace?.phase !== "placement")
                  cancelPicking();
                return;
              }
              if (contextPoint) {
                dismissLocationMenu();
                return;
              }
              setPublicSelection(null);
              setPulsePlace(null);
              setContextPoint(null);
              setPlaceSearchOpen(false);
              setCompassSheetOpen(false);
              clearRouteSelection();
              setSelected(null);
              setPerson(null);
              setClusterActivityIds(null);
              setClusterPersonIds(null);
              router.setParams({ beacon: undefined, person: undefined });
            }}
            explorationTarget={activeAreaTarget}
            controlCommand={controlCommand}
            mapStyle={mapStyle}
            onRecenter={
              activeAreaTarget
                ? () => setTargetRevision((revision) => revision + 1)
                : undefined
            }
            onBearingChange={setBearing}
            onViewportChange={handleViewportChange}
            onCameraCommandSettled={onSurpriseSettled}
          />
        ) : null}


        <SocialDirectorySummaryPreview
          summary={selectedDirectory}
          visible={!!selectedDirectory}
          onClose={() => setDirectorySelection(null)}
          onAction={async () => {
            if (!selectedDirectory || !userId) return false;
            await performDirectoryAction(selectedDirectory, data, userId, act);
            setDirectorySelection(null);
          }}
        />

        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: headerTop,
            left: Math.max(
              0,
              (mapSize.width - tokens.layout.contentMaxWidth) / 2,
            ),
            right: Math.max(
              0,
              (mapSize.width - tokens.layout.contentMaxWidth) / 2,
            ),
            zIndex: 20,
            elevation: 20,
          }}
        >
          {pickMode ? (
            activeSearchVisible ? (
              <View
                onLayout={(event) =>
                  setPlaceSearchHeaderHeight(event.nativeEvent.layout.height)
                }
                style={{
                  padding: 12,
                  gap: 8,
                  backgroundColor: colors.white,
                  borderRadius: 16,
                }}
              >
                <Field
                  label="Search location"
                  placeholder="City, address or place"
                  value={exploration.query}
                  onChangeText={exploration.setQuery}
                  autoFocus
                />
                <Button
                  compact
                  secondary
                  title="Back to pin"
                  onPress={() => {
                    Keyboard.dismiss();
                    setPlaceSearchOpen(false);
                  }}
                />
              </View>
            ) : null
          ) : (
            <MapExplorationHeader
              key={viewerKey}
              searchActive={mapIsFocused && searchOverlayOpen}
              areaLabel={
                exploration.area?.kind === "place"
                  ? exploration.area.label
                  : undefined
              }
              onBackNearMe={() => {
                if (discoveryRestore.current)
                  discoveryRestore.current.cameraChanged = true;
                setPublicSelection(null);
                setPulsePlace(null);
                setSelected(null);
                setPerson(null);
                if (nearMeArea.current) {
                  exploration.setArea(nearMeArea.current);
                  setTargetRevision((value) => value + 1);
                } else {
                  setCompassSheetOpen(true);
                  void handleUseMyLocation();
                }
              }}
              query={exploration.query}
              onQueryChange={exploration.setQuery}
              onQuerySubmit={searchSubmit}
              calm={calm}
              onQuickFilter={(value) => {
                if (!userId && value === "Friends") { requestSignIn(); return; }
                setFeedbackAction((n) => n + 1);
                chooseQuickFilter(value);
              }}
              filters={exploration.filters}
              friendLabel={friendLabel}
              friendChoices={friendChoices}
              hasProfileInterests={profileInterests.length > 0}
              focusInterests={focusInterests}
              onToggleInterestFocus={userId ? () => { setInterestFocusViewer(focusInterests ? null : userId); setQuickMenu(null); } : undefined}
              focusFree={focusFree}
              onToggleFreeFocus={userId && mapPreferences.showFriends ? () => setFreeFocusViewer(focusFree ? null : userId) : undefined}
              menu={quickMenu}
              onMenuChange={(next) => {
                if (!userId && next === "friends") { requestSignIn(); return; }
                closePopovers();
                setQuickMenu(next);
              }}
              onFriendScopeChange={(scope) => {
                if (scope) setLastFriendScope(scope);
                setFeedbackAction((n) => n + 1);
                exploration.setFilters({
                  ...exploration.filters,
                  friendScope: scope,
                });
              }}
              onCategoriesChange={(next) => {
                setFeedbackAction((n) => n + 1);
                setSelectedCategories(next);
              }}
              onPersonalizedChange={(value) => {
                if (!userId) { requestSignIn(); return; }
                exploration.setFilters({
                  ...exploration.filters,
                  personalizedRanking: value,
                });
              }}
              onSurprise={pickSurprise}
              surpriseBusy={!!surprise?.pending}
              surpriseDisabled={
                planFocus
                  ? "Leave Plan Focus to pick a nearby Beacon"
                  : !snapshotReady || !viewport
                    ? "Map is loading"
                    : undefined
              }
              onExploreArea={() => {
                closePopovers();
                setPlaceSearchOpen(false);
                setPlaceSearchOpen(true);
              }}
              onOpenFilters={() => {
                closePopovers();
                setAdvancedFiltersOpen(true);
              }}
              activeFilterCount={activeFilterCount}
              activeChips={activeChips}
              planFocusControl={planFocus ? (
                <MapPlanFocusBar
                  title={planFocus.label.replace(/^Plan: /, "")}
                  stopCount={planFocus.points.length}
                  onFit={() =>
                    setControlCommand((previous) => ({
                      kind: mapContextCameraKind(planFocus.points),
                      coordinates: planFocus.points,
                      revision: (previous?.revision ?? 0) + 1,
                    }))
                  }
                  onOpen={() => router.push({
                    pathname: "/plan/[id]",
                    params: { id: planFocus.key.slice("context:plan:".length) },
                  })}
                  onExit={() => clearContexts(planFocus.key)}
                />
              ) : threadFocus && focusedThread && decisionFocusKind ? (
                <MapPlanFocusBar
                  title={focusedThread.title}
                  decisionKind={decisionFocusKind}
                  stopCount={threadFocus.points.length}
                  onFit={() => setControlCommand((previous) => ({
                    kind: mapContextCameraKind(threadFocus.points), coordinates: threadFocus.points,
                    revision: (previous?.revision ?? 0) + 1,
                  }))}
                  openControl={<PlanningChoicesButton threadId={focusedThread.id} focused />}
                  onExit={() => clearContexts(threadFocus.key)}
                />
              ) : undefined}
              onRemoveChip={removeActiveChip}
              onClearContexts={
                contextViews.length >= 3 ? () => clearContexts() : undefined
              }
              onSearchFocus={() => {
                closePopovers();
                setPlaceSearchOpen(true);
              }}
              loading={loading}
              sharingIndicator={shareIndicator}
              onHeightChange={setHeaderHeight}
            />
          )}
        </View>

        {activeSearchVisible ? (
          <View
            style={{
              position: "absolute",
              top:
                headerTop +
                (pickMode ? placeSearchHeaderHeight + 8 : headerHeight),
              left: Math.max(
                0,
                (mapSize.width - tokens.layout.contentMaxWidth) / 2,
              ),
              right: Math.max(
                0,
                (mapSize.width - tokens.layout.contentMaxWidth) / 2,
              ),
              zIndex: 13,
              paddingTop:
                (publicDiscovery.error &&
                  publicDiscovery.error !== dismissedMapError) ||
                (feedbackResult > dismissedFeedback &&
                  !hasVisibleBeacons &&
                  !publicMapRows.length &&
                  publicDiscovery.ready)
                  ? 48
                  : 0,
              paddingHorizontal: tokens.layout.screenGutter,
            }}
          >
            {pickMode ? (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                style={{
                  maxHeight: Math.max(
                    120,
                    mapSize.height - headerTop - placeSearchHeaderHeight - 140,
                  ),
                  backgroundColor: colors.white,
                  borderRadius: 16,
                }}
                contentContainerStyle={{ padding: 12 }}
              >
                <WorldwidePlaceSearch
                  query={exploration.query}
                  onChoose={exploreWorldPlace}
                />
              </ScrollView>
            ) : (
              <MapSearchOverlay
                visible
                maxHeight={Math.max(
                  120,
                  Math.min(
                    430,
                    mapSize.height -
                      headerTop -
                      headerHeight -
                      mapBottomClearance -
                      16,
                  ),
                )}
                query={exploration.query}
                beacons={onlyFollowing ? searchActivityResults.filter(row => followingIds.has(row.id)) : searchActivityResults}
                publicBeacons={(onlyFollowing ? rankedPublic.filter(row => followingIds.has(row.activity_id)) : rankedPublic)
                  .filter(
                    (row) =>
                      !searchActivityResults.some(
                        (activity) => activity.id === row.activity_id,
                      ),
                  )
                  .slice(0, 5)}
                onSelectPublicBeacon={(row) =>
                  choosePublicBeacon(row.activity_id)
                }
                people={discoveryActive ? [] : searchPeopleResults}
                places={searchPlaceResults}
                recentQueries={recentQueries}
                onSelectBeacon={(activity) => {
                  rememberSearch(exploration.query);
                  exploration.setQuery("");
                  setPlaceSearchOpen(false);
                  chooseBeacon(activity.id);
                }}
                onSelectPerson={(profile) => {
                  rememberSearch(exploration.query);
                  exploration.setQuery("");
                  setPlaceSearchOpen(false);
                  choosePerson(profile.id);
                }}
                onSelectPlace={(place) => {
                  rememberSearch(exploration.query);
                  exploreSavedPlace(place);
                }}
                onSelectRecent={chooseRecent}
                summaries={mapPreferences.liveUpdates ? pulse.summaries : []}
                pulsePlaces={pulse.demoPlaces
                  .filter(
                    (place) => !!query && matchesSearch(query, place.name),
                  )
                  .slice(0, 6)}
                onSelectPulsePlace={(place) => {
                  exploration.setQuery("");
                  exploration.setArea({
                    kind: "place",
                    label: place.name,
                    coordinate: { latitude: place.lat, longitude: place.lng },
                    zoom: 16,
                    source: "demo",
                  });
                  choosePulsePlace(place);
                }}
                communities={directoryRows.map((row) => ({
                  id: row.entity_id,
                  name: row.name,
                  kind: communityKind[row.entity_type],
                  description: row.description,
                }))}
                discoveryMessage={
                  publicDiscovery.error ??
                  (directoryResult?.snapshot === data
                    ? directoryResult.error
                    : undefined)
                }
                personReason={(profile) =>
                  userId ? personDiscoveryReason(data, profile, userId) : ""
                }
                onSelectCommunity={(id, kind) => {
                  setPlaceSearchOpen(false);
                  const row = directoryRows.find(
                    (item) =>
                      item.entity_id === id &&
                      communityKind[item.entity_type] === kind,
                  );
                  if (!row) return;
                  openCommunity(row);
                }}
                onChooseWorldPlace={exploreWorldPlace}
                onStartPickingLocation={startPickingLocation}
              />
            )}
          </View>
        ) : null}

        {snapshotReady &&
        !loading &&
        !selected &&
        !person &&
        !selectedPublic &&
        !pulsePlace &&
        !panel &&
        !pickMode &&
        !optionsOpen &&
        !compassSheetOpen &&
        !contextViews.length &&
        !calm &&
        ((publicDiscovery.error &&
          publicDiscovery.error !== dismissedMapError) ||
          ((feedbackResult > dismissedFeedback ||
            (!userId && !dismissedGuestEmpty && !publicDiscovery.error)) &&
            !hasVisibleBeacons &&
            !publicMapRows.length &&
            publicDiscovery.ready)) ? (
          <View
            testID="map-result-status"
            accessibilityLiveRegion="polite"
            style={{
              position: "absolute",
              top: headerTop + headerHeight,
              left: 12,
              right: 12,
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              backgroundColor: colors.white,
              paddingLeft: 12,
              borderBottomWidth: 1,
              borderColor: colors.line,
              zIndex: 14,
            }}
          >
            <Text numberOfLines={2} style={[styles.muted, { flex: 1 }]}>
              {publicDiscovery.error
                ? "Couldn't refresh results."
                : !userId ? "No public Beacons here yet. Pan the Map or try another search."
                : onlyFollowing ? "No followed Beacons match here." : "No Beacons match these filters."}
            </Text>
            {!publicDiscovery.error && (userId || feedbackResult > dismissedFeedback) && (
              <Button
                compact
                secondary
                title={onlyFollowing ? "Show all Beacons" : "Broaden"}
                accessibilityLabel={onlyFollowing ? "Show all Beacons" : "Clear Friends and category filters"}
                onPress={() => onlyFollowing ? removeActiveChip("following") : chooseQuickFilter("All")}
              />
            )}
            {publicDiscovery.error ? (
              <Button
                compact
                secondary
                title="Retry"
                onPress={() => {
                  setDismissedMapError(null);
                  publicDiscovery.refresh();
                }}
              />
            ) : null}
            <IconButton
              label="Dismiss map message"
              onPress={() => {
                if (!userId) setDismissedGuestEmpty(true);
                setDismissedFeedback(feedbackAction);
                setDismissedMapError(publicDiscovery.error ?? null);
              }}
            >
              <X size={18} color={colors.ink} />
            </IconButton>
            {wantsHappeningNow(exploration.filters) &&
              (exploration.filters.time === "Upcoming" ||
                (exploration.filters.when &&
                  exploration.filters.when !== "Any")) && (
                <View style={{ width: "100%", paddingBottom: 6 }}>
                  <Text style={styles.muted}>
                    Happening now also requires{" "}
                    {exploration.filters.time === "Upcoming"
                      ? "Upcoming"
                      : exploration.filters.when}
                    .
                  </Text>
                  <Button
                    compact
                    secondary
                    title="Remove Happening now"
                    onPress={() => removeActiveChip("now")}
                  />
                </View>
              )}
          </View>
        ) : null}
        {!pickMode && surpriseMessage ? (
          <View
            testID="map-surprise-message"
            accessibilityLiveRegion="polite"
            style={[
              styles.card,
              {
                position: "absolute",
                top: headerTop + headerHeight + 8,
                left: 16,
                right: 16,
                padding: 10,
                gap: 5,
                zIndex: 22,
              },
            ]}
          >
            <Text style={styles.body}>{surpriseMessage}</Text>
            <View style={styles.row}>
              <Button
                compact
                secondary
                title="Broaden filters"
                onPress={() => {
                  setSurpriseMessage("");
                  setAdvancedFiltersOpen(true);
                }}
              />
              <IconButton
                label="Dismiss Surprise message"
                onPress={() => setSurpriseMessage("")}
              >
                <X size={18} color={colors.ink} />
              </IconButton>
            </View>
          </View>
        ) : null}
        {createdNotice ? (
          <View
            accessibilityLiveRegion="polite"
            style={{
              position: "absolute",
              top: headerTop + headerHeight + 8,
              alignSelf: "center",
              paddingHorizontal: 14,
              paddingVertical: 9,
              borderRadius: 18,
              backgroundColor: colors.ink,
              zIndex: 20,
            }}
          >
            <Text style={{ color: colors.white, fontWeight: "700" }}>
              Beacon created
            </Text>
          </View>
        ) : null}

        {selectedIdea && mapAnchor && (
          <MapIdeaPreview key={selectedIdea.id} point={selectedIdea} anchor={mapAnchor}
            bounds={{ ...mapSize, top: headerTop + headerHeight + 12, bottom: mapBottomClearance + 8 }}
            close={() => setPlanningPinSelection(null)}
            shuffle={() => {
              const idea = nextIdea(selectedIdea);
              updateMapPreference({ ideaPins: mapPreferences.ideaPins.map(pin =>
                "idea:" + pin.city === idea.id ? { ...pin, recipe: idea.ideaRecipe! } : pin) });
              setPlanningPinSelection({ viewer: userId, id: idea.id, idea });
            }}
          />
        )}
        {mapIsFocused && planningPin && !selectedIdea && !pickMode && mapAnchor && (
          <MapPlanningPreview
            key={`${userId}:${planningPin.id}`}
            point={planningPin}
            anchor={mapAnchor}
            bounds={{ ...mapSize, top: headerTop + headerHeight + 12, bottom: mapBottomClearance + 8 }}
            onClose={() => setPlanningPinSelection(null)}
            onOpen={(id) => {
              setPlanningPinSelection(null);
              router.push({ pathname: "/council/[id]", params: { id } });
            }}
          />
        )}
        {askGroupViewerKey === viewerKey && mapIsFocused && pickMode && selectedPlace && selectedPlaceReadable && (
          <Sheet title="Ask Group" visible centered hideHandle snapHeight={334} maxWidth={388} onClose={() => setAskGroupViewerKey(null)} maxHeightPercent={85}>
            <Text numberOfLines={1} style={[styles.muted, { marginBottom: 6 }]}>{selectedPlace.label}</Text>
            <PlanningModeMenu layout="list" onSelect={createAtPickedLocation} />
          </Sheet>
        )}
        <MyBeaconsSheet
          visible={myBeaconsOpen}
          onClose={() => setMyBeaconsOpen(false)}
          hosting={myBeacons.hosting}
          joined={myBeacons.joined}
          places={safePlaces}
          now={now}
          onSelect={selectMyBeacon}
        />
        {(compassSheetOpen || mapControlSettingsOpen || weatherOpen) &&
          !pickMode &&
          !selectedPlace && (
            <Pressable
              testID="map-toolbar-dismiss-area"
              accessibilityRole="button"
              accessibilityLabel="Dismiss map controls by tapping the map"
              onPress={closePopovers}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: detailTab ? 31 : 20,
              }}
            />
          )}
        {!pickMode &&
        !selectedPlace &&
        !activeSearchVisible &&
        controlsVisible &&
        !clusterActivityIds &&
        !planningPin &&
        !beaconPreviewOpen ? (
          <View
            testID="map-control-rail"
            pointerEvents="box-none"
            style={{
              position: "absolute",
              top: controlsTop,
              right: Math.max(insets.right + 12, 16),
              height: availableControlHeight,
              alignItems: "flex-end",
              gap: 10,
              zIndex: detailTab ? 32 : 21,
            }}
          >
            <View style={{ flexDirection: "row", gap: 6 }}>
              {Platform.OS !== "web" &&
                Math.abs(((bearing + 540) % 360) - 180) > 3 && (
                  <MapControl
                    label="Reset map north"
                    onPress={() =>
                      setControlCommand((previous) => ({
                        kind: "north",
                        revision: (previous?.revision ?? 0) + 1,
                      }))
                    }
                  >
                    <View style={{ transform: [{ rotate: `${-bearing}deg` }] }}>
                      <Compass size={17} color={colors.green} />
                    </View>
                  </MapControl>
                )}
              <MapControl
                label="Navigation"
                expanded={compassSheetOpen}
                selected={compassSheetOpen}
                onPress={() => {
                  const next = !compassSheetOpen;
                  closePopovers();
                  setCompassSheetOpen(next);
                  setPlaceSearchOpen(false);
                }}
              >
                <Navigation size={19} color={colors.green} />
              </MapControl>
            </View>
            {displayControlVisible && (
              <MapControl
                label="Map Display"
                expanded={mapControlSettingsOpen}
                selected={mapControlSettingsOpen}
                onPress={() => {
                  const next = !mapControlSettingsOpen;
                  closePopovers();
                  setMapControlSettingsOpen(next);
                }}
              >
                <Layers size={19} color={colors.green} />
              </MapControl>
            )}
            {weatherControlVisible && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Weather"
                onLayout={(event) =>
                  setWeatherButtonWidth(event.nativeEvent.layout.width)
                }
                accessibilityHint={
                  weather.value
                    ? `${Math.round(weather.value.temperature)} degrees Fahrenheit, ${condition?.label}`
                    : "Weather for the viewed map area"
                }
                accessibilityState={{ expanded: weatherOpen }}
                aria-expanded={weatherOpen}
                onPress={() => {
                  const next = !weatherOpen;
                  closePopovers();
                  setWeatherOpen(next);
                }}
                style={{
                  minHeight: 44,
                  paddingHorizontal: planFocus ? 0 : 10,
                  minWidth: planFocus ? 44 : 102,
                  borderRadius: 22,
                  backgroundColor: colors.white,
                  borderWidth: 1,
                  borderColor: weatherOpen ? colors.green : colors.line + "99",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                }}
              >
                <WeatherIcon size={16} color={colors.green} />
                {!planFocus && (
                  <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 12 }}>
                    {weather.value
                      ? `Weather ${Math.round(weather.value.temperature)}°`
                      : weather.loading
                        ? "Weather…"
                        : "Weather"}
                  </Text>
                )}
              </Pressable>
            )}
            {(compassSheetOpen || mapControlSettingsOpen || weatherOpen) && (
              <MapControlPopover
                title={
                  compassSheetOpen
                    ? "Navigation"
                    : weatherOpen
                      ? "Weather"
                      : "Map Display"
                }
                onClose={closePopovers}
                width={Math.min(
                  236,
                  mapSize.width -
                    Math.max(insets.right + 12, 16) -
                    (weatherOpen ? weatherButtonWidth + 8 : 52) -
                    insets.left -
                    12,
                )}
                right={weatherOpen ? weatherButtonWidth + 8 : 52}
                top={Math.max(
                  0,
                  Math.min(
                    compassSheetOpen ? 0 : weatherOpen ? 108 : 54,
                    availableControlHeight - (compassSheetOpen ? 250 : 210),
                  ),
                )}
                maxHeight={availableControlHeight}
              >
                {compassSheetOpen ? (
                  renderCompassActions()
                ) : weatherOpen ? (
                  <>
                    <Text style={styles.label}>Viewed map area</Text>
                    {weather.value ? (
                      <>
                        <Text style={styles.h2}>
                          {Math.round(weather.value.temperature)}°F ·{" "}
                          {condition?.label}
                        </Text>
                        <Text style={styles.body}>
                          Feels like {Math.round(weather.value.feelsLike)}°F
                        </Text>
                        <Text style={styles.muted}>
                          Humidity {Math.round(weather.value.humidity)}% · Wind{" "}
                          {Math.round(weather.value.wind)} mph
                        </Text>
                      </>
                    ) : (
                      <Text
                        accessibilityLiveRegion="polite"
                        style={styles.muted}
                      >
                        {weather.loading
                          ? "Loading current weather…"
                          : "Weather is unavailable. Try again shortly."}
                      </Text>
                    )}
                    {!weather.value && !weather.loading && (
                      <Button
                        title="Retry Weather"
                        compact
                        secondary
                        onPress={weather.retry}
                      />
                    )}
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel="Weather data by Open-Meteo"
                      onPress={() =>
                        void Linking.openURL("https://open-meteo.com/")
                      }
                      style={{ minHeight: 44, justifyContent: "center" }}
                    >
                      <Text style={styles.muted}>
                        Weather data by Open-Meteo
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <MapStyleControls
                      style={mapStyle}
                      onStyle={(value) => {
                        setMapStyle(value);
                        updateMapPreference({ style: value });
                      }}
                    />
                    <Button
                      title="More Map Settings"
                      compact
                      secondary
                      onPress={() => {
                        closePopovers();
                        setOptionsOpen(true);
                      }}
                    />
                  </>
                )}
              </MapControlPopover>
            )}
            {offline && <Text style={styles.label}>Offline</Text>}
          </View>
        ) : null}

        {!pickMode &&
        !activeSearchVisible &&
        !beaconPreviewOpen &&
        !selected &&
        !person &&
        !selectedPublic &&
        !planningPin &&
        !pulsePlace &&
        !optionsOpen &&
        !myBeaconsOpen &&
        !advancedFiltersOpen &&
        !selectedDirectory &&
        !detailTab &&
        !contextPoint &&
        !clusterActivityIds &&
        !clusterPersonIds &&
        !addUpdate &&
        !mapControlSettingsOpen &&
        !weatherOpen &&
        !compassSheetOpen ? (
          <View
            pointerEvents="box-none"
            style={{
              position: "absolute",
              right: Math.max(insets.right + 12, 16),
              bottom: mapBottomClearance + (Platform.OS === "web" ? 30 : 0),
              flexDirection: "row", alignItems: "center", gap: 8,
              zIndex: 21,
            }}
          >
            {ordinaryPlanningEnabled && viewport && !planningPin && !selectedPlace && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={generatedIdeas.length ? "Clear ideas" : emptyIdeas ? "Dismiss idea message" : "Generate ideas"}
                accessibilityHint={generatedIdeas.length ? "Remove suggested pins" : "Find nearby city ideas"}
                disabled={!preferencesReady}
                onPress={toggleIdeas}
                style={({ pressed }) => ({
                  minHeight: 44, maxWidth: Math.max(90, mapSize.width - 108), paddingHorizontal: 12, gap: 6,
                  flexDirection: "row", alignItems: "center", justifyContent: "center",
                  borderRadius: 22, borderWidth: generatedIdeas.length ? 1 : 0, borderColor: colors.green,
                  backgroundColor: generatedIdeas.length ? colors.lime : "transparent", opacity: pressed ? 0.7 : 1,
                  boxShadow: "0 2px 6px #132d291A",
                })}>
                {!generatedIdeas.length && <GlassLayer radius={22} />}
                <View>{generatedIdeas.length || emptyIdeas
                  ? <X size={18} color={colors.ink} />
                  : <Lightbulb size={19} color={colors.green} />}</View>
                <Text style={{ flexShrink: 1, color: colors.ink, fontWeight: "600", fontSize: 13 }}>
                  {generatedIdeas.length ? "Clear ideas" : emptyIdeas ? "No cities here. Zoom out." : "Ideas"}
                </Text>
              </Pressable>
            )}
            <MapControl label="Choose a place" onPress={startPickingLocation}>
              <MapPinPlus size={21} color={colors.green} />
            </MapControl>
          </View>
        ) : null}
        {pickMode &&
        !activeSearchVisible &&
        (!selectedPlace || selectedPlace.phase === "placement") ? (
          <View
            testID="map-place-instructions"
            style={{
              position: "absolute",
              top: headerTop + 8,
              alignSelf: "center",
              maxWidth: mapSize.width - 24,
              padding: 8,
              gap: 8,
              flexDirection: "row",
              alignItems: "center",
              borderRadius: 16,
              backgroundColor: colors.white,
              borderWidth: 1,
              borderColor: colors.line,
              zIndex: 22,
            }}
          >
            <Text style={[styles.muted, { flexShrink: 1 }]}>
              Tap the map to choose a place.
            </Text>
            <IconButton
              label="Search for a location"
              onPress={() => {
                exploration.setQuery("");
                setPlaceSearchOpen(true);
              }}
            >
              <Search size={18} color={colors.green} />
            </IconButton>
            <Button compact secondary title="Cancel" onPress={cancelPicking} />
          </View>
        ) : null}
        {pickMode &&
        pickingDraft &&
        !activeSearchVisible &&
        selectedPlace &&
        mapAnchor ? (
          <MapCallout
            testID="map-place-confirmation"
            compact
            maxWidth={260}
            anchor={mapAnchor}
            bounds={{
              ...mapSize,
              top: headerTop + 8,
              bottom: mapBottomClearance,
            }}
          >
            <View
              style={{
                padding: 8,
                gap: 4,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.line,
                backgroundColor: colors.white,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              >
                <MapPin size={15} color={colors.green} />
                <Text
                  numberOfLines={1}
                  style={[styles.label, { flex: 1, fontSize: 12 }]}
                >
                  {selectedPlace.label}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Search for a location"
                  hitSlop={2}
                  onPress={() => {
                    exploration.setQuery("");
                    setPlaceSearchOpen(true);
                  }}
                  style={{
                    width: 40,
                    height: 40,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Search size={16} color={colors.green} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel location placement"
                  hitSlop={2}
                  onPress={cancelPicking}
                  style={{
                    width: 40,
                    height: 40,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={18} color={colors.ink} />
                </Pressable>
              </View>
              {!!locationPickError && (
                <Text accessibilityRole="alert" style={styles.error}>
                  {locationPickError}
                </Text>
              )}
              <View style={{ flexDirection: "row", gap: 8 }}>
                {
                  <Pressable
                    accessibilityRole="button"
                    onPress={confirmPickedLocation}
                    style={{
                      flex: 1,
                      minHeight: 44,
                      justifyContent: "center",
                      alignItems: "center",
                      borderRadius: 10,
                      backgroundColor: "#AFE8C3",
                    }}
                  >
                    <Text
                      style={{
                        color: "#12382C",
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      Use This Location
                    </Text>
                  </Pressable>
                }
              </View>
            </View>
          </MapCallout>
        ) : null}

        {!pickMode &&
          !surprise?.pending &&
          selectedPublic &&
          !person &&
          !selected && (
            <MapCallout
              testID="map-public-callout"
              onDismiss={() => setPublicSelection(null)}
              compact
              maxWidth={mapTooltip.beaconWidth}
              maxContentHeight={mapTooltip.beaconMaxHeight}
              anchor={mapAnchor}
              bounds={{
                ...mapSize,
                top: headerTop + headerHeight + 12,
                bottom: mapBottomClearance,
              }}
            >
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={{ flexShrink: 1, maxHeight: mapTooltip.beaconMaxHeight }}
                contentContainerStyle={{ paddingBottom: 0 }}
              >
                <PublicBeaconPreview
                  key={selectedPublic.activity_id}
                  summary={selectedPublic}
                  adaptiveDiscovery
                  compact
                  hideClose
                  mapPreview
                  headerAccessory={
                    <MapTooltipClose
                      label="Close map preview"
                      onClose={() => setPublicSelection(null)}
                    />
                  }
                  onClose={() => setPublicSelection(null)}
                  onJoined={(id) => {
                    setPublicSelection(null);
                    router.setParams({ beacon: id });
                  }}
                />
                {!publicMapRows.some(
                  (row) => row.activity_id === selectedPublic.activity_id,
                ) && (
                  <Text style={styles.muted}>
                    Selected Beacon is outside the current filters.
                  </Text>
                )}
                <SurprisePreviewActions
                  visible={
                    !!surprise &&
                    !surprise.pending &&
                    surprise.contextKey === surpriseContextKey &&
                    surprise.picked.kind === "public" &&
                    surprise.picked.id === selectedPublic.activity_id
                  }
                  selectionId={`public-${selectedPublic.activity_id}`}
                  canTryAnother={surprisePool.length > 1}
                  canReturn={surprise?.canReturn === true}
                  onTryAnother={pickSurprise}
                  onBack={backFromSurprise}
                />
              </ScrollView>
            </MapCallout>
          )}
        {!pickMode &&
        !surprise?.pending &&
        (person || (selected && !detailTab)) ? (
          <MapCallout
            testID="map-tooltip"
            key={person ?? selected}
            compact
            pointWhenClamped
            onDismiss={() => {
              clearRouteSelection();
              setPerson(null);
              setSelected(null);
              setPublicSelection(null);
              setDetailTab(null);
            }}
            maxWidth={person ? mapTooltip.width : mapTooltip.beaconWidth}
            markerClearance={person ? undefined : mapTooltip.beaconMarkerClearance}
            maxContentHeight={person ? mapTooltip.maxHeight : mapTooltip.beaconMaxHeight}
            anchor={mapAnchor}
            bounds={{
              ...mapSize,
              top: headerTop + headerHeight + 12,
              bottom: mapBottomClearance,
              ...(person
                ? {
                    exclusionRight: mapTooltip.controlRailWidth,
                    exclusionBottom:
                      headerTop + headerHeight + mapTooltip.controlRailHeight,
                  }
                : {}),
            }}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ flexShrink: 1, maxHeight: person ? mapTooltip.maxHeight : mapTooltip.beaconMaxHeight }}
              contentContainerStyle={{ paddingBottom: 0 }}
            >
              {person ? (
                <MapPersonPreview
                  personId={person}
                  onBeacon={chooseBeacon}
                  onClose={() => {
                    clearRouteSelection();
                    setPerson(null);
                  }}
                />
              ) : (
                <>
                  <MapTooltip
                    onShowContext={focusContext}
                    beaconId={selected}
                    personId={null}
                    pinned={!!focusedPlace}
                    onDetails={() => selected && openActivityDetails(selected)}
                    onOpenPeople={() =>
                      selected && openActivityPeopleDetails(selected)
                    }
                    onPerson={choosePerson}
                    onFeature={(feature) =>
                      selected && openActivityDetails(selected, feature)
                    }
                    onMessage={() =>
                      selected && openActivityDetails(selected, "chat")
                    }
                    onClose={() => {
                      clearRouteSelection();
                      setSelected(null);
                      setDetailTab(null);
                    }}
                  />
                  {selected &&
                    !safeActivities.some((a) => a.id === selected) && (
                      <Text style={styles.muted}>
                        Selected Beacon is outside the current filters.
                      </Text>
                    )}
                  <SurprisePreviewActions
                    visible={
                      !!surprise &&
                      !surprise.pending &&
                      surprise.contextKey === surpriseContextKey &&
                      surprise.picked.kind === "activity" &&
                      surprise.picked.id === selected
                    }
                    selectionId={`activity-${selected}`}
                    canTryAnother={surprisePool.length > 1}
                    canReturn={surprise?.canReturn === true}
                    onTryAnother={pickSurprise}
                    onBack={backFromSurprise}
                  />
                </>
              )}
            </ScrollView>
          </MapCallout>
        ) : null}
        {!pickMode && clusterActivityIds && clusterPersonIds ? (
          <MapCallout
            anchor={mapAnchor}
            testID="map-cluster-callout"
            onDismiss={() => {
              setClusterActivityIds(null);
              setClusterPersonIds(null);
            }}
            compact
            maxWidth={mapTooltip.width}
            bounds={{
              ...mapSize,
              top: headerTop + headerHeight + 12,
              bottom: mapBottomClearance,
            }}
          >
            <MapNearbyPanel
              compact={clusterActivityIds.length + clusterPersonIds.length + nearbyPlanningPoints.length <= 5}
              key={clusterSelectionId}
              initialSection={clusterSection}
              planningPoints={nearbyPlanningPoints}
              onPlanning={openPlanningPin}
              beaconIds={onlyFollowing ? clusterActivityIds.filter(id => followingIds.has(id)) : clusterActivityIds}
              personIds={clusterPersonIds.filter((id) =>
                mapLocations.some((row) => row.owner_id === id),
              )}
              publicBeacons={publicDiscovery.rows.filter((row) =>
                clusterActivityIds.includes(row.activity_id) && (!onlyFollowing || followingIds.has(row.activity_id)),
              )}
              onPublicBeacon={choosePublicBeacon}
              onBeacon={(id) => chooseBeacon(id, false, null)}
              onPerson={choosePerson}
              onClose={() => {
                setClusterActivityIds(null);
                setClusterPersonIds(null);
              }}
              onFit={() => {
                if (discoveryRestore.current)
                  discoveryRestore.current.cameraChanged = true;
                setClusterActivityIds(null);
                setClusterPersonIds(null);
                setControlCommand((previous) => ({
                  kind: "fit",
                  coordinates: clusterCoordinates,
                  zoom: 20,
                  fitPadding: 8,
                  revision: (previous?.revision ?? 0) + 1,
                }));
              }}
            />
          </MapCallout>
        ) : null}
        {!pickMode && selected && detailTab ? (
          <BeaconOverviewSheet
            onMapSpaceChange={onSheetMapHeight}
            key={selected}
            onShowContext={focusContext}
            beaconId={selected}
            onFocusLocation={(id) => {
              setDetailTab(null);
              selectMyBeacon(id);
            }}
            initialTab={detailTab}
            onBeacon={(id) => openActivityDetails(id)}
            onClose={() => setDetailTab(null)}
          />
        ) : null}

        {pickMode &&
        !pickingDraft &&
        selectedPlace &&
        selectedPlaceReadable &&
        selectedPlace.phase !== "placement" &&
        !activeSearchVisible &&
        mapAnchor &&
        !addUpdate ? (
          <MapCallout
            testID="map-place-menu"
            motion="place"
            maxWidth={288}
            anchor={mapAnchor}
            onDismiss={cancelPicking}
            bounds={{
              ...mapSize,
              top: headerTop + 8,
              bottom: mapBottomClearance + 8,
            }}
          >
            <MapPlaceActions
              maxHeight={placeMenuHeight}
              title={selectedPlace.label}
              onClose={cancelPicking}
              onCreate={() => createAtPickedLocation("beacon")}
              onAskGroup={() => setAskGroupViewerKey(viewerKey)}
              onUpdate={() => openAddUpdate()}
              onDirections={() => {
                const url = physicalDirectionsUrl(
                  selectedPlace.latitude,
                  selectedPlace.longitude,
                );
                finishPicking();
                if (url) void Linking.openURL(url).catch(() => {});
              }}
              onSearch={() => {
                exploration.setQuery("");
                setPlaceSearchOpen(true);
              }}
            >
              {pulsePlace &&
              (selectedPlace.knownPlace ||
                placeSummary ||
                happeningHereRows.length > 0) ? (
                <PulsePlacePreview
                  detailsOnly
                  scopeKey={pulseScopeKey}
                  place={pulsePlace}
                  summary={placeSummary}
                  onClose={cancelPicking}
                  onAdd={openAddUpdate}
                  onConfirm={pulse.confirm}
                  confirmedUntil={pulse.confirmedUntil(pulsePlace.placeKey)}
                  lastAnswers={pulse.lastAnswers(pulsePlace.placeKey)}
                  onCreateBeacon={createAtPulsePlace}
                  onDirections={directionsAtPulsePlace}
                  onPing={() =>
                    router.push({
                      pathname: "/councils",
                      params: {
                        newPing: "yes",
                        placeLabel: pulsePlace.name,
                        pingSeed: String(Date.now()),
                      },
                    })
                  }
                  onNearby={() => {
                    setPulsePlace(null);
                    resetFilters();
                    exploration.setQuery("");
                    setPlaceSearchOpen(true);
                  }}
                  onReportNote={pulse.reportNote}
                  happeningHere={
                    happeningHereRows.length ? happeningHereRows : undefined
                  }
                />
              ) : null}
            </MapPlaceActions>
          </MapCallout>
        ) : null}
        <AddLiveUpdateSheet
          visible={addUpdate && !!pulsePlace}
          place={pulsePlace}
          scopeKey={pulseScopeKey}
          initialAnswers={initialAnswers}
          onClose={() => setAddUpdate(false)}
          onPost={pulse.post}
          onPosted={() => {
            setPulsePopPlaceKey(pulsePlace?.placeKey);
            setPulsePopToken((value) => value + 1);
          }}
        />
        <MapOptions
          visible={optionsOpen}
          onClose={() => setOptionsOpen(false)}
          liveUpdates={mapPreferences.liveUpdates}
          onLiveUpdates={(value) => updateMapPreference({ liveUpdates: value })}
          showWeather={mapPreferences.showWeather}
          onShowWeather={(value) => updateMapPreference({ showWeather: value })}
          showFriends={mapPreferences.showFriends}
          friendsApplicable={showAvatars && friends.size > 0}
          onShowFriends={(value) => updateMapPreference({ showFriends: value })}
          onFit={() => {
            if (discoveryRestore.current)
              discoveryRestore.current.cameraChanged = true;
            setOptionsOpen(false);
            setControlCommand((previous) => ({
              kind: "fit",
              revision: (previous?.revision ?? 0) + 1,
            }));
          }}
          onExplore={() => {
            setOptionsOpen(false);
            setPlaceSearchOpen(true);
          }}
        />
        {mapPreferences.liveUpdates && pulse.error && pulsePlace ? (
          <View
            accessibilityRole="alert"
            style={{
              position: "absolute",
              top: headerTop + headerHeight + 10,
              left: 12,
              right: 68,
              zIndex: 23,
              padding: 12,
              borderRadius: 14,
              backgroundColor: colors.white,
            }}
          >
            <Text style={styles.muted}>{pulseCopy.unavailable}</Text>
            <Button
              title={pulseCopy.retry}
              compact
              secondary
              onPress={pulse.refresh}
            />
          </View>
        ) : null}
        {mapPreferenceError ? (
          <View
            style={{
              position: "absolute",
              top: headerTop + headerHeight + 12,
              left: 12,
              right: 68,
              zIndex: 21,
              padding: 10,
              backgroundColor: colors.white,
              borderRadius: 12,
            }}
          >
            <Text style={styles.muted}>{mapPreferenceError}</Text>
            <Button
              title="Dismiss"
              compact
              secondary
              onPress={() => setMapPreferenceError("")}
            />
          </View>
        ) : null}
        {spacePreviewId ? (
          <SpaceProfilePreview
            spaceId={spacePreviewId}
            visible
            onClose={() => setSpacePreviewId(null)}
          />
        ) : null}
        <AdvancedMapFilters
          visible={advancedFiltersOpen}
          onClose={() => setAdvancedFiltersOpen(false)}
          filters={exploration.filters}
          onChange={(value) => {
            if (
              discoveryRestore.current &&
              JSON.stringify(selectedBeaconCategories(value)) !==
                JSON.stringify(selectedCategories)
            )
              discoveryRestore.current.categoriesChanged = true;
            setFeedbackAction((n) => n + 1);
            exploration.setFilters(value);
          }}
          audiences={mapAudiences}
          planOptions={planFilterOptions}
          resultCount={visibleActivities.length}
          selectedCategories={activeCategories}
          onCategoriesChange={setSelectedCategories}
          friendChoices={friendChoices}
          hasProfileInterests={profileInterests.length > 0}
        />

        {squadPreviewId ? (
          <SquadProfilePreview
            squadId={squadPreviewId}
            visible
            onClose={() => setSquadPreviewId(null)}
          />
        ) : null}
        {organizationPreviewId
          ? (() => {
              const organization = data.organizations.find(
                (row) => row.id === organizationPreviewId,
              );
              const authorized =
                !!organization &&
                !!userId &&
                data.viewer_id === userId &&
                !!activeOrganizationRole(
                  organization,
                  data.organization_members,
                  userId,
                ) &&
                !data.organization_bans.some(
                  (ban) =>
                    ban.organization_id === organization.id &&
                    ban.user_id === userId,
                ) &&
                !data.blocks.some(
                  (block) =>
                    (block.blocker_id === organization.owner_id &&
                      block.blocked_id === userId) ||
                    (block.blocker_id === userId &&
                      block.blocked_id === organization.owner_id),
                );
              return (
                <Sheet
                  title={
                    authorized ? organization!.name : "Organization unavailable"
                  }
                  visible
                  onClose={() => setOrganizationPreviewId(null)}
                >
                  {authorized ? (
                    <>
                      <Text style={styles.h2}>{organization!.name}</Text>
                      <Txt muted>
                        {organization!.description || "A shared organization."}
                      </Txt>
                      <Button
                        title="View organization"
                        onPress={() => {
                          const id = organization!.id;
                          setOrganizationPreviewId(null);
                          setTimeout(
                            () =>
                              router.push({
                                pathname: "/organization/[id]",
                                params: { id },
                              }),
                            320,
                          );
                        }}
                      />
                    </>
                  ) : (
                    <Txt muted>This organization is unavailable.</Txt>
                  )}
                </Sheet>
              );
            })()
          : null}
      </KeyboardAvoidingView>
    </BeaconCommunitiesProvider>
  );
}
