import { selectBeaconAttention } from "@/src/features/people/attention";
import { HubHeader } from "@/src/shared/HubHeader";
import { UpNextCard, LivingActivitySection } from "../components/feed/LivingActivitySection";
import { homePresentation } from "@/src/features/onboarding/presentation";
import { useOnboarding } from "@/src/features/onboarding/runtime";
import { HomeIdeas } from "../../maps/BeaconIdeas";
import { VisitorInvitation } from "@/src/features/onboarding/VisitorInvitation";
import { PublicBeaconPreview } from "@/src/features/discovery/PublicBeaconPreview";
import { usePublicBeacons } from "@/src/features/discovery/usePublicBeacons";
import type { PublicBeaconSummary } from "@/src/features/discovery/types";
import { supabase } from "@/src/shared/supabase";
import {
  HomeInvitation,
  SemanticEmpty,
} from "@/src/features/onboarding/OnboardingUI";
import { activeAt, currentActivity, personalSchedule, presenceFor } from "../livingActivity";
import { visibleStatusAttachment } from "../statusAttachments";
import { liveOwnedStatuses } from "../components/feed/statusActions";
import { useAvailabilityNow } from "../availabilityClock";
import { dropInLabel, isDropIn } from "@/src/features/dropIn/dropIn";
import { RowChevron } from "@/src/shared/RowChevron";
import { discoveryActivities } from "../discoverySelectors";
import React, { useCallback, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  router,
  useFocusEffect,
  useIsFocused,
  useLocalSearchParams,
  type Href,
} from "expo-router";
import { shareBeaconInvitation } from "@/src/features/sharing/shareBeacon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tabBarClearance } from "@/src/theme";
import {
  Bookmark,
  CalendarRange,
  CloudOff,
  FolderOpen,
  DoorOpen,
  Handshake,
  Inbox,
  Map as MapIcon,
  LayoutTemplate,
} from "lucide-react-native";
import type { Activity } from "@/src/shared/types";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { usePreferences } from "@/src/shared/preferences";
import { useExploration } from "@/src/shared/exploration";
import { resetDiscoveryFilters } from "@/src/shared/explorationFilters";
import { explorationFilterCount } from "@/src/features/maps/filtering";
import { activityWhen, friendIds } from "@/src/shared/domain";
import { crew } from "@/src/shared/browsing";
import {
  canReadBeaconActivity,
  canReadActivityPreview,
  canUseBeaconModules,
} from "@/src/features/beacons/beaconModules";
import { canViewBeaconMeetingDetails } from "@/src/features/people/previews/personPreview";
import { canViewProfile } from "@/src/features/profile/privacy";
import {
  beaconCapacity,
  beaconSeatCount,
  isApprovedGoing,
} from "@/src/features/beacons/permissions";
import {
  BeaconFeedCard,
  type BeaconFeedCardProps,
} from "@/src/features/beacons/components/BeaconFeedCard";
import { SocialFriendsSection } from "@/src/features/beacons/components/feed/SocialFriendsSection";
import { HomeAction } from "@/src/features/beacons/components/HomeAction";
import { Skeleton, useDesignTheme } from "@/src/shared/design-system";
import {
  Button,
  Field,
  Sheet,
  Txt,
  uiHaptics,
} from "@/src/shared/ui";

function HomeShortcut({ title, subtitle, Icon, tone, label, trailing, divider, onPress }: {
  title: string;
  subtitle?: string;
  Icon: typeof DoorOpen;
  tone: string;
  label?: string;
  trailing?: string;
  divider?: boolean;
  onPress: () => void;
}) {
  const { colors, tokens } = useDesignTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label || title} accessibilityHint={subtitle} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 61, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10,
        borderTopWidth: divider ? 1 : 0, borderColor: colors.border, opacity: pressed ? 0.68 : 1,
      })}>
      <View style={{ width: 38, height: 38, borderRadius: 14, backgroundColor: tone + "20", alignItems: "center", justifyContent: "center" }}>
        <Icon size={18} color={tone} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text numberOfLines={2} style={{ ...tokens.type.secondary, fontWeight: "600", color: colors.textPrimary }}>{title}</Text>
        {!!subtitle && <Text style={{ ...tokens.type.caption, color: colors.textSecondary }}>{subtitle}</Text>}
      </View>
      {trailing ? <Text style={{ ...tokens.type.caption, color: tone, fontWeight: "700", letterSpacing: 0.5 }}>{trailing}</Text>
        : <RowChevron compact color={colors.textSecondary} />}
    </Pressable>
  );
}

export default function ActivitiesScreen() {
  const { colors: designColors, tokens } = useDesignTheme();
  const {
    data,
    userId,
    act,
    loading,
    error: storeError,
    refresh,
    demoScenario,
    demo,
    switchDemoScenario,
  } = useBeacon();
  const exploration = useExploration();
  const hasFilters = !!(exploration.query.trim() || exploration.area || explorationFilterCount(exploration.filters));
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const clock = useNow(30000, focused);
  const schedule = useMemo(() => personalSchedule(data, userId, clock), [data, userId, clock]);
  const now = Math.max(clock, useAvailabilityNow(schedule.transition, focused));
  const { priority, next } = now >= schedule.transition ? personalSchedule(data, userId, now) : schedule;
  const responseCount = useMemo(() => selectBeaconAttention(data, userId, now), [data, userId, now]);
  const publicBeacons = usePublicBeacons("", null, undefined, !userId);
  const publicNow = publicBeacons.rows.filter((row) =>
    Date.parse(row.starts_at) <= now && Date.parse(row.ends_at) > now).slice(0, 2);
  const publicUpcoming = publicBeacons.rows.filter((row) =>
    Date.parse(row.starts_at) > now).slice(0, 3);
  const renderPublicBeacon = (summary: PublicBeaconSummary) => (
    <PublicBeaconPreview
      key={summary.activity_id}
      summary={summary}
      compact
      adaptiveDiscovery
      hideClose
      onClose={() => {}}
      onJoined={(id) => router.push({ pathname: "/activity/[id]", params: { id } })}
      onDetails={() => router.push({ pathname: "/discover/[id]", params: { id: summary.activity_id } })}
    />
  );
  const progress = useOnboarding();
  const simulatedError = __DEV__ && demo && demoScenario === "offline";
  const home = useMemo(() => homePresentation(
    data,
    userId,
    now,
    progress.keys,
    progress.status,
    loading,
    storeError || simulatedError,
  ), [data, userId, now, progress.keys, progress.status, loading, storeError, simulatedError]);
  const currentId = useMemo(
    () => userId && data.viewer_id === userId
      ? currentActivity(data, userId, userId, now)?.activity.id
      : undefined,
    [data, userId, now],
  );
  const emptyUpcoming = userId && !currentId && home.kind === "compact"
    ? <HomeInvitation welcome={false} />
    : undefined;
  const params = useLocalSearchParams<{
    filter?: string;
    participation?: string;
    confirmed?: string;
    entryExpired?: string;
  }>();
  const [refreshing, setRefreshing] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(60);
  const [requestError, setRequestError] = useState("");
  const [reportActivityId, setReportActivityId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [rsvpActivityId, setRsvpActivityId] = useState<string | null>(null);
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const { showAvatars } = usePreferences();
  useFocusEffect(
    useCallback(() => {
      if (params.filter === "Past") {
        router.replace({
          pathname: "/your-activity",
          params: { historyExpanded: "yes" },
        } as Href);
      } else if (
        params.confirmed === "yes" ||
        params.participation === "confirmed"
      ) {
        router.replace("/your-activity" as Href);
      } else if (params.filter === "Now" || params.filter === "Upcoming") {
        router.replace({
          pathname: "/browse-beacons",
          params: { section: params.filter === "Now" ? "now" : "upcoming" },
        } as Href);
      }
    }, [params.confirmed, params.filter, params.participation]),
  );
  const goToActivity = useCallback((id: string) => {
    router.push({ pathname: "/activity/[id]", params: { id } });
  }, []);
  const goToMap = useCallback((id: string) => {
    router.push({ pathname: "/(tabs)", params: { beacon: id } });
  }, []);
  const handleRefresh = useCallback(async () => {
    if (simulatedError) {
      switchDemoScenario("disconnected");
      return;
    }
    setRefreshing(true);
    setRequestError("");
    try {
      await refresh();
    } catch (failure) {
      setRequestError(
        failure instanceof Error
          ? failure.message
          : "Could not refresh Beacons.",
      );
    } finally {
      setRefreshing(false);
    }
  }, [refresh, simulatedError, switchDemoScenario]);
  const shareActivity = useCallback(
    async (activity: Activity) => {
      await shareBeaconInvitation(data, userId, activity);
    },
    [data, userId],
  );
  const respond = useCallback(
    async (activity: Activity, status: "going" | "interested" | "withdraw") => {
      if (
        !userId ||
        data.viewer_id !== userId ||
        !canReadBeaconActivity(data, activity, userId)
      ) {
        throw new Error("This Beacon is no longer available to you.");
      }
      if (activity.mode === "solo" || activity.owner_id === userId)
        throw new Error("This Beacon does not accept your RSVP.");
      await act("rsvp", { id: activity.id, status });
    },
    [act, data, userId],
  );
  const handleRsvpSheet = useCallback(
    async (status: "going" | "interested" | "withdraw") => {
      const activity = data.activities.find(
        (item) => item.id === rsvpActivityId,
      );
      if (!activity) return;
      setRsvpBusy(true);
      setRequestError("");
      try {
        await respond(activity, status);
        if (status === "going") void uiHaptics.success();
        setRsvpActivityId(null);
      } catch (failure) {
        setRequestError(
          failure instanceof Error
            ? failure.message
            : "Could not update your response.",
        );
      } finally {
        setRsvpBusy(false);
      }
    },
    [data.activities, respond, rsvpActivityId],
  );
  const findActivityPlace = useCallback(
    (activity: Activity) => {
      if (
        !userId ||
        data.viewer_id !== userId ||
        !canViewBeaconMeetingDetails(data, activity.id, userId)
      )
        return undefined;
      return data.places.find((place) => place.activity_id === activity.id);
    },
    [data, userId],
  );
  const buildCardProps = useCallback(
    (activity: Activity): BeaconFeedCardProps => {
      const hostCandidate = data.profiles.find(
        (profile) => profile.id === activity.owner_id,
      );
      const hostProfile =
        userId &&
        data.viewer_id === userId &&
        hostCandidate &&
        canViewProfile(data, hostCandidate, userId)
          ? hostCandidate
          : undefined;
      const place = findActivityPlace(activity);
      const rsvp = data.rsvps.find(
        (row) => row.activity_id === activity.id && row.user_id === userId,
      );
      const acceptedCount = beaconSeatCount(data, activity);
      const capacity = beaconCapacity(data, activity);
      const liveOrUpcoming =
        activity.status === "scheduled" && Date.parse(activity.ends_at) > now;
      const hasHostOrCanRead = !!userId && data.viewer_id === userId;
      const safeAvatars =
        showAvatars && hasHostOrCanRead
          ? crew(data, activity)
              .filter(
                ({ person, status }) =>
                  (status === "Going" || status === "Hosting") &&
                  canViewProfile(data, person, userId!),
              )
              .filter(
                ({ person }) =>
                  person.id === activity.owner_id ||
                  isApprovedGoing(
                    activity,
                    data.rsvps.find(
                      (row) =>
                        row.activity_id === activity.id &&
                        row.user_id === person.id,
                    ),
                  ),
              )
              .slice(0, 4)
              .map(({ person }) => ({ id: person.id, name: person.name }))
          : [];
      const canOpenChat =
        !!userId &&
        activity.enable_chat !== false &&
        canUseBeaconModules(data, activity, userId);
      const friendHost =
        !!userId && friendIds(data, userId).includes(activity.owner_id);
      const saved = data.beacon_favorites.some(
        (favorite) =>
          favorite.owner_id === userId && favorite.activity_id === activity.id,
      );
      const canMap = !!place && place.online_url == null;
      const location = place
        ? place.online_url
          ? { label: "Online", kind: "online" as const }
          : {
              label: place.label || "Place to be decided",
              kind: "physical" as const,
            }
        : null;
      return {
        activityId: activity.id,
        title: activity.title,
        category: activity.category,
        decorationEmoji: activity.decoration_emoji,
        decorationAccent: activity.decoration_accent,
        startsAt: activity.starts_at,
        endsAt: activity.ends_at,
        activityStatus: activity.status,
        activityMode: activity.mode,
        whenLabel: activityWhen(activity, new Date(now)),
        hostName:
          hostProfile?.name ??
          (activity.owner_id === userId ? "You" : "Beacon host"),
        hostAvatarUri: null,
        location,
        goingAvatars: safeAvatars,
        goingCount: acceptedCount,
        target: activity.target_count ?? null,
        capacityRemaining:
          activity.capacity_limit == null
            ? null
            : Math.max(0, activity.capacity_limit - acceptedCount),
        rsvpStatus: rsvp?.status ?? null,
        approved: isApprovedGoing(activity, rsvp),
        joinApprovalGranted: rsvp?.approved === true,
        approvalRequired:
          activity.approval_required || activity.mode === "invite",
        isHost: activity.owner_id === userId,
        isFull: capacity.full,
        isClosed: capacity.closed || !liveOrUpcoming,
        isPast: !liveOrUpcoming,
        saved,
        onOpen: () => goToActivity(activity.id),
        onRSVP: (status) => respond(activity, status),
        onChangeRSVP:
          rsvp?.status === "going" || rsvp?.status === "requested"
            ? () => {
                setRequestError("");
                setRsvpActivityId(activity.id);
              }
            : undefined,
        onMap: canMap ? () => goToMap(activity.id) : undefined,
        onChat: canOpenChat
          ? () =>
              router.push({
                pathname: "/activity/[id]",
                params: { id: activity.id, tab: "chat" },
              })
          : friendHost
            ? () =>
                router.push({
                  pathname: "/messages/[id]",
                  params: { id: activity.owner_id },
                })
            : undefined,
        onSave: () =>
          act("save_beacon", { activity_id: activity.id, saved: !saved }).then(
            () => undefined,
          ),
        onShare: () => shareActivity(activity),
        onReport: () => {
          setRequestError("");
          setReportActivityId(activity.id);
          setReportReason("");
        },
      };
    },
    [
      act,
      data,
      findActivityPlace,
      goToActivity,
      goToMap,
      now,
      respond,
      setReportActivityId,
      setReportReason,
      shareActivity,
      showAvatars,
      userId,
    ],
  );
  const loadBrowseActivities = useCallback(
    (period: "Active" | "Upcoming") =>
      discoveryActivities(
        data,
        userId,
        now,
        period,
        exploration.query,
        exploration.filters,
        exploration.area,
      ),
    [
      data,
      userId,
      now,
      exploration.query,
      exploration.filters,
      exploration.area,
    ],
  );
  // Leave Browse complete. Each personal Beacon gets just one card on Home.
  const { nowPreview, upcomingPreview, liveDropIn } = useMemo(() => {
    if (!userId || data.viewer_id !== userId) return { nowPreview: [], upcomingPreview: [], liveDropIn: undefined };
    const shown = new Set([priority?.id ?? next?.id]);
    if (data.is_demo || data.capabilities?.living_activity) {
      const featured = presenceFor(data, userId)?.sharing !== false
        ? visibleStatusAttachment(data, liveOwnedStatuses(data, userId, now)[0], userId, now) : null;
      if (featured?.type === "beacon") shown.add(featured.id);
      if (!featured) shown.add(currentId);
    }
    const liveDropIn = data.activities.find(item =>
      !shown.has(item.id) && isDropIn(item) && activeAt(item, now) && canReadActivityPreview(data, item, userId) &&
      !beaconCapacity(data, item).closed,
    );
    shown.add(liveDropIn?.id);
    return {
      liveDropIn,
      nowPreview: loadBrowseActivities("Active").filter(item => !shown.has(item.id)).slice(0, 2),
      upcomingPreview: loadBrowseActivities("Upcoming").filter(item => !shown.has(item.id)).slice(0, 2),
    };
  }, [data, userId, now, currentId, priority, next, loadBrowseActivities]);
  const selectedRsvpActivity = data.activities.find(
    (activity) => activity.id === rsvpActivityId,
  );
  const selectedRsvp =
    selectedRsvpActivity &&
    data.rsvps.find(
      (row) =>
        row.activity_id === selectedRsvpActivity.id && row.user_id === userId,
    );
  const browse = (section?: "now" | "upcoming") =>
    router.push(
      section
        ? ({ pathname: "/browse-beacons", params: { section } } as Href)
        : ("/browse-beacons" as Href),
    );
  const hubHeading = (title: string, link: string, onPress: () => void) => (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.space.sm,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{
          flex: 1,
          minWidth: 0,
          color: designColors.textPrimary,
          ...tokens.type.titleSmall,
          fontWeight: "700", letterSpacing: -0.4,
        }}
      >
        {title}
      </Text>
      <HomeAction title={link} onPress={onPress} header="link" />
    </View>
  );
  const visibleError =
    requestError ||
    storeError ||
    (simulatedError
      ? "Simulated connection error. Reconnect to load Beacons."
      : "");
  async function report() {
    if (!reportActivityId || !reportReason.trim()) return;
    setReportBusy(true);
    setRequestError("");
    try {
      await act("report", {
        id: reportActivityId,
        reason: reportReason.trim(),
      });
      setReportActivityId(null);
      setReportReason("");
    } catch (failure) {
      setRequestError(
        failure instanceof Error
          ? failure.message
          : "Could not submit that report.",
      );
    } finally {
      setReportBusy(false);
    }
  }
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: designColors.bg }}>
      <ScrollView
        testID="beacons-home-scroll"
        style={Platform.OS === "android" && { marginBottom: tabBarClearance(insets.bottom) }}
        refreshControl={
          <RefreshControl
            progressViewOffset={userId ? headerHeight : 0}
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
          />
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: tokens.layout.contentMaxWidth,
          alignSelf: "center",
          padding: tokens.layout.screenGutter,
          paddingTop: userId ? headerHeight : tokens.layout.screenGutter,
          gap: userId ? 16 : tokens.space.md,
          paddingBottom: (Platform.OS === "android" ? 0 : tabBarClearance(insets.bottom)) + tokens.layout.scrollClearance,
        }}
      >
        {visibleError ? (
          <View
            accessibilityRole="alert"
            style={{
              gap: tokens.space.xs,
              padding: tokens.space.md,
              borderWidth: 1,
              borderColor: designColors.danger,
              borderRadius: tokens.radius.card,
              backgroundColor: designColors.surface,
            }}
          >
            <Text
              style={{ color: designColors.danger, ...tokens.type.secondary }}
            >
              {visibleError}
            </Text>
            <Button
              title="Try again"
              secondary
              onPress={() => void handleRefresh()}
            />
          </View>
        ) : null}
        {params.entryExpired === "1" && (
          <Text accessibilityRole="alert" style={{ color: designColors.textSecondary }}>
            Your saved link expired. You can start again from Beacons.
          </Text>
        )}
        {!userId && home.kind !== "loading" && <><VisitorInvitation /><HomeIdeas /></>}
        {userId && priority && <UpNextCard personId={userId} upcoming={priority} priorityAt={now} />}
        {userId && home.kind === "welcome" && !home.friends && <HomeInvitation welcome findFriends />}
        {userId && <View testID="home-friends-section">
            <SocialFriendsSection key={userId}
              inviteInWelcome={home.kind === "welcome" && !home.friends} />
        </View>}
        {userId && home.kind === "welcome" && !!home.friends && <HomeInvitation welcome />}
        {userId && data.viewer_id === userId && (
          <View testID="home-personal-timeline" style={{ gap: 14 }}>
            {!priority && (
              <UpNextCard personId={userId} upcoming={next} emptyUpcoming={emptyUpcoming} />
            )}
            <View>
              <HomeShortcut
                title="Start drop-in"
                subtitle="Let friends join what you’re doing"
                Icon={DoorOpen} tone={designColors.secondary}
                onPress={() => router.push("/drop-in" as Href)}
              />
              {liveDropIn && <HomeShortcut
                title={dropInLabel(liveDropIn.title) || "Drop-in Beacon"}
                subtitle={`Drop in · ${Math.ceil((Date.parse(liveDropIn.ends_at) - now) / 60000)} min left`}
                Icon={DoorOpen} tone={designColors.secondary} divider trailing="LIVE"
                onPress={() => goToActivity(liveDropIn.id)}
              />}
              <HomeShortcut title="Double Yes" subtitle="Pick something to do with a friend" Icon={Handshake}
                tone={designColors.accent} divider onPress={() => router.push("/double-yes" as Href)} />
              {responseCount > 0 && (
                <HomeShortcut title="Responses & Invitations" Icon={Inbox} tone={designColors.accent}
                  trailing={responseCount > 99 ? "99+" : String(responseCount)} divider
                  label={`Responses & Invitations, ${responseCount} pending`}
                  onPress={() => router.push({ pathname: "/responses", params: { scope: "beacons" } })} />
              )}
            </View>
            <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: designColors.border, paddingTop: 12 }}>
              {hubHeading("Your Activity", "See all", () => router.push("/your-activity" as Href))}
              {(data.is_demo || data.capabilities?.living_activity) && (
                <LivingActivitySection key={userId} personId={userId} compact dashboard suggestIdeas showLower={false}
                  displayedBeaconIds={[priority?.id ?? next?.id]} />
              )}
            </View>
          </View>
        )}
        {home.kind === "loading" ? (
          <Skeleton height={160} borderRadius={12} />
        ) : null}
          {!userId && supabase && publicBeacons.ready && !publicBeacons.error && !publicNow.length && !publicUpcoming.length ? (
            <View testID="home-explore-beacons" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
              <HomeAction title="Explore map" icon={<MapIcon size={17} color={designColors.accent} />}
                label="Explore Beacons on Map" onPress={() => router.navigate({ pathname: "/(tabs)", params: { mapDiscovery: "yes" } })} plain />
              <HomeAction title="Browse public plans" label="Explore all Beacons" header="link" onPress={() => browse()} />
            </View>
          ) : <View
            testID="home-explore-beacons"
            style={{
              gap: 8,
              borderTopWidth: 1,
              borderTopColor: designColors.border,
              paddingTop: 12,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                flexWrap: "wrap",
                justifyContent: "space-between",
              }}
            >
              <Text
                accessibilityRole="header"
                style={{
                  color: designColors.textPrimary,
                  ...tokens.type.titleSmall,
                  fontWeight: "500",
                }}
              >
                {userId ? "Explore Beacons" : "Public Beacons"}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <HomeAction
                  title="See all"
                  label="Explore all Beacons"
                  header="link"
                  onPress={() => browse()}
                />
                <HomeAction
                  title="Map"
                  icon={<MapIcon size={16} color={designColors.accent} />}
                  label="Explore Beacons on Map"
                  onPress={() =>
                    router.navigate({
                      pathname: "/(tabs)",
                      params: { mapDiscovery: "yes" },
                    })
                  }
                  plain
                />
              </View>
            </View>
            {!userId && (!supabase || publicBeacons.error) ? (
              <View style={{flexDirection:"row", gap:12, alignItems:"center", paddingVertical:12,flexWrap:"wrap"}}>
                <CloudOff size={22} color={designColors.textSecondary} />
                <View style={{flex:1,minWidth:130}}>
                  <Txt muted>Public Beacons are temporarily unavailable.</Txt>
                </View>
                <Button title="Try again" compact secondary onPress={publicBeacons.refresh} />
              </View>
            ) : (!userId && !publicBeacons.ready) || (loading && !data.activities.length) ? (
              <Skeleton height={110} borderRadius={12} />
            ) : !(userId ? nowPreview.length || upcomingPreview.length : publicNow.length || publicUpcoming.length) ? (
              userId && hasFilters ? (
                <SemanticEmpty name="empty.filtered" density="inline" action={{
                  label: "Clear filters",
                  onPress: () => {
                    exploration.setQuery("");
                    exploration.setArea(null);
                    exploration.setFilters(resetDiscoveryFilters());
                  },
                }} />
              ) : <Txt muted>No Beacons to explore right now.</Txt>
            ) : null}
            {(userId ? nowPreview.length : publicNow.length) ? (
              <Text
                accessibilityRole="header"
                style={{
                  color: designColors.textSecondary,
                  fontSize: 12,
                  fontWeight: "500",
                  marginTop: 6,
                }}
              >
                Happening Now
              </Text>
            ) : null}
            {userId ? nowPreview.map((activity) => (
              <BeaconFeedCard
                key={activity.id}
                presentation="discovery"
                compact
                {...buildCardProps(activity)}
              />
            )) : publicNow.map(renderPublicBeacon)}
            {(userId ? upcomingPreview.length : publicUpcoming.length) ? (
              <Text
                accessibilityRole="header"
                style={{
                  color: designColors.textSecondary,
                  fontSize: 12,
                  fontWeight: "500",
                  marginTop: 6,
                }}
              >
                Coming Up
              </Text>
            ) : null}
            {userId ? upcomingPreview.map((activity) => (
              <BeaconFeedCard
                key={activity.id}
                presentation="discovery"
                compact
                {...buildCardProps(activity)}
              />
            )) : publicUpcoming.map(renderPublicBeacon)}
          </View>}
          {userId ? <View
            collapsable={false}
            style={{
              borderTopWidth: 1,
              borderTopColor: designColors.border,
              marginTop: 6,
              paddingTop: 12,
            }}
          >
            <Text
              accessibilityRole="header"
              style={{
                color: designColors.textPrimary,
                ...tokens.type.titleSmall,
                fontWeight: "600",
              }}
            >
              Saved &amp; Tools
            </Text>
            <View
              testID="saved-tools-entry"
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 8,
                paddingTop: 6,
              }}
            >
              {(
                [
                  { title: "Plans", path: "/plans", icon: CalendarRange },
                  {
                    title: "Saved",
                    path: "/my-collection?section=saved",
                    icon: Bookmark,
                  },
                  {
                    title: "Templates",
                    path: "/my-collection?section=templates",
                    icon: LayoutTemplate,
                  },
                  { title: "Library", path: "/library", icon: FolderOpen },
                ] as const
              ).map(({ title, path, icon: Icon }) => (
                <View key={title} style={{ flexGrow: 1, flexBasis: "40%", minWidth: 114 }}>
                  <HomeAction
                    title={title}
                    stretch
                    prominent
                    icon={<Icon size={18} color={designColors.accent} />}
                    onPress={() => router.push(path as Href)}
                  />
                </View>
              ))}
            </View>
          </View> : (
            <Pressable accessibilityRole="button" onPress={() => router.push("/legal")} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ textAlign: "center", color: designColors.accent }}>Privacy, safety &amp; support</Text>
            </Pressable>
          )}
      </ScrollView>
      {userId && (
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", top: insets.top, left: 0, right: 0 }}
          onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}
        >
          <HubHeader title="Beacons" showActions testID="beacons-header-column" />
        </View>
      )}
      <Sheet
        title="Your response"
        visible={!!rsvpActivityId}
        onClose={() => setRsvpActivityId(null)}
      >
        {selectedRsvpActivity ? (
          <Text
            style={{
              color: designColors.textSecondary,
              ...tokens.type.secondary,
            }}
          >
            {selectedRsvpActivity.title}
          </Text>
        ) : null}
        {requestError ? (
          <Text
            accessibilityRole="alert"
            style={{ color: designColors.danger, ...tokens.type.caption }}
          >
            {requestError}
          </Text>
        ) : null}
        <Button
          title={
            selectedRsvpActivity?.approval_required
              ? "Request to join"
              : "I'm In"
          }
          disabled={
            rsvpBusy ||
            (!!selectedRsvpActivity &&
              beaconCapacity(data, selectedRsvpActivity).full &&
              selectedRsvp?.status !== "going")
          }
          onPress={() => selectedRsvpActivity && void handleRsvpSheet("going")}
        />
        <Button
          title="Maybe"
          secondary
          disabled={rsvpBusy}
          onPress={() =>
            selectedRsvpActivity && void handleRsvpSheet("interested")
          }
        />
        {selectedRsvp ? (
          <Button
            title="I'm Out"
            secondary
            disabled={rsvpBusy}
            onPress={() => void handleRsvpSheet("withdraw")}
          />
        ) : null}
      </Sheet>
      <Sheet
        title="Report Beacon"
        visible={!!reportActivityId}
        onClose={() => {
          if (!reportBusy) {
            setReportActivityId(null);
            setReportReason("");
          }
        }}
      >
        <Text
          style={{
            color: designColors.textSecondary,
            ...tokens.type.secondary,
          }}
        >
          Tell us why this Beacon should be reviewed. It will not be reported
          until you submit.
        </Text>
        <Field
          label="Reason"
          value={reportReason}
          onChangeText={setReportReason}
          placeholder="Describe the concern"
          multiline
        />
        {requestError ? (
          <Text
            accessibilityRole="alert"
            style={{ color: designColors.danger, ...tokens.type.caption }}
          >
            {requestError}
          </Text>
        ) : null}
        <Button
          title={reportBusy ? "Sending report…" : "Submit report"}
          disabled={reportBusy || !reportReason.trim()}
          onPress={() => void report()}
        />
        <Button
          title="Cancel"
          secondary
          disabled={reportBusy}
          onPress={() => {
            setReportActivityId(null);
            setReportReason("");
          }}
        />
      </Sheet>
    </View>
  );
}
