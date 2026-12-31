import { sharedWindow } from "../../sharedWindow";
import { CollectionArt } from "../CollectionArt";
import { RowChevron } from "@/src/shared/RowChevron";
import { rewardTint } from "@/src/features/beacons/rewardLooks";
import { LoginToUse } from "@/src/features/auth/LoginToUse";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  FlatList,
  useWindowDimensions,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect, useIsFocused, type Href } from "expo-router";
import {
  X,
  Star,
  Radar,
  Radio,
  Check,
  ChevronDown,
  ChevronUp,
  LayoutList,
  SlidersHorizontal,
  Columns2,
  CalendarPlus,
  UserPlus,
} from "lucide-react-native";
import { HomeAction } from "../HomeAction";
import { useDesignTheme } from "@/src/shared/design-system";
import { NavigationFilterChip } from "@/src/shared/NavigationTabs";
import { Button, Txt } from "@/src/shared/ui";
import { useBeacon } from "@/src/shared/store";
import { usePreferences } from "@/src/shared/preferences";
import { useNow } from "@/src/shared/useNow";
import { nextAvailabilityExpiry } from "../../availability";
import { useAvailabilityNow } from "../../availabilityClock";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import { StatusViewer } from "./StatusViewer";
import { SharedStatusControl } from "./SharedStatusControl";
import { PeopleActivityLine } from "./PeopleActivityLine";
import { beaconMarkerColor, beaconMarkerState, personMarkerBadges, prepareMapIdentity } from "@/src/features/maps/markerIdentity";
import { planningDestination } from "@/src/features/planning/inbox";
import {
  availabilityLabel,
  homeFriendAvailability,
  prioritizeFreeFriends,
  filterSocialFriends,
  socialFriends,
  type SocialFriend,
} from "../../socialFriends";
import {
  initializeFriendsScope,
  useFriendsBrowseState,
} from "../../friendsBrowseSession";
import { hubInviteeParams } from "../../hubSelectors";
import {
  eligibleCreationInvitees,
  validateCreationInvitees,
} from "../../createHandoff";
import {
  usePlanningSelection,
  startPlanningDraft,
} from "../../socialPlanningSession";

export function useSocialFriendsController(includeActivityPreview = false) {
  const { colors, tokens } = useDesignTheme();
  const { data, userId, loading, getCurrentData } = useBeacon();
  const focused = useIsFocused();
  const homeNow = useNow(30000, focused);
  const expiry = useMemo(() =>
    nextAvailabilityExpiry(data.viewer_id === userId ? data.presence : undefined, homeNow),
  [data.presence, data.viewer_id, homeNow, userId]);
  const now = Math.max(homeNow, useAvailabilityNow(expiry, focused));
  const friends = useMemo(
    () => socialFriends(data, userId, now, includeActivityPreview),
    [data, userId, now, includeActivityPreview],
  );
  const [selectedIds, setSelectedIds] = usePlanningSelection(userId);
  const [browse, updateBrowse] = useFriendsBrowseState(userId);
  const [session, setSession] = useState({
    viewer: userId,
    detailId: null as string | null,
    error: "",
  });
  if (session.viewer !== userId)
    setSession({ viewer: userId, detailId: null, error: "" });
  const { detailId, error } = session;
  const setDetailId = (id: string | null) =>
    setSession((previous) => ({ ...previous, detailId: id }));
  const setError = (message: string) =>
    setSession((previous) => ({ ...previous, error: message }));
  const afterDetail = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!loading && userId && data.viewer_id === userId) {
      initializeFriendsScope(
        userId,
        friends.some((friend) => friend.starred),
        data.lists
          .filter((list) => list.owner_id === userId)
          .map((list) => list.id),
      );
    }
  }, [data, friends, loading, userId]);
  useEffect(() => {
    afterDetail.current = null;
    return () => {
      afterDetail.current = null;
    };
  }, [userId]);
  const scoped = useMemo(() => filterSocialFriends(friends, data, userId, {
    query: "",
    filter: "All",
    scope: browse.scope,
  }), [browse.scope, data, friends, userId]);
  const filtered = useMemo(() => {
    const matches = browse.filter === "All" && !browse.query.trim() ? scoped : filterSocialFriends(friends, data, userId, browse);
    return browse.scope === "friends" && browse.filter === "All" && !browse.query.trim()
      ? prioritizeFreeFriends(matches) : matches;
  }, [browse, data, friends, scoped, userId]);
  const { available, inBeacons } = useMemo(() => {
    let available = 0;
    let inBeacons = 0;
    for (const friend of scoped) {
      if (friend.availability === "available" || friend.availability === "ending-soon") available += 1;
      if (friend.currentBeacon || friend.beacon) inBeacons += 1;
    }
    return { available, inBeacons };
  }, [scoped]);
  const detail = friends.find((friend) => friend.id === detailId);
  const toggle = (id: string) => {
    setSelectedIds(
      selectedIds.includes(id)
        ? selectedIds.filter((value) => value !== id)
        : [...selectedIds, id],
    );
    setError("");
  };
  const openProfile = (id: string) => {
    const action = () =>
      router.push({ pathname: "/person/[id]", params: { id } });
    if (detailId) {
      afterDetail.current = action;
      setDetailId(null);
    } else action();
  };
  const plan = (invitees = selectedIds) => {
    try {
      const snapshot = getCurrentData();
      if (!snapshot || snapshot.viewer_id !== userId) return;
      validateCreationInvitees(snapshot, userId, invitees);
      const params = hubInviteeParams(
        invitees,
        eligibleCreationInvitees(snapshot, userId),
      );
      const planSession = startPlanningDraft(userId);
      setError("");
      router.push({
        pathname: "/create",
        params: { ...params, planSession, kind: "beacon", editor: "yes" },
      });
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Review your selection.",
      );
    }
  };
  const clearPlanning = () => {
    setSelectedIds([]);
    setError("");
  };
  const ping = () => router.push({ pathname: "/planning/create", params: { kind: "ping" } });
  const eligible = useMemo(() => new Set(eligibleCreationInvitees(data, userId)), [data, userId]);
  const selectedForPlanning = useMemo(() => new Set(selectedIds), [selectedIds]);
  const action = selectedIds.length ? (
    <View testID="social-plan-action" style={{ gap: 8, paddingVertical: 6 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 6,
        }}
      >
        <Text
          style={{
            color: colors.textPrimary,
            ...tokens.type.secondary,
          }}
        >
          {selectedIds.length} selected
        </Text>
        <View style={{ flex: 1 }} />
        <HomeAction
          title="Clear"
          label="Clear selection"
          plain
          onPress={clearPlanning}
        />
      </View>
      <ScrollView
        style={{ maxHeight: 88 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 4,
        }}
      >
        {selectedIds.map((id) => {
          const name = eligible.has(id)
            ? friends.find((friend) => friend.id === id)?.name
            : undefined;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={
                "Remove " + (name ?? "unavailable person") + " from plan"
              }
              onPress={() => toggle(id)}
              style={{
                maxWidth: "100%",
                minHeight: 44,
                minWidth: 44,
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 10,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 22,
                backgroundColor: colors.surfaceRaised,
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  flexShrink: 1,
                  color: colors.textSecondary,
                  ...tokens.type.caption,
                }}
              >
                {name ?? "Unavailable person"}
              </Text>
              <X size={13} color={colors.textSecondary} />
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <HomeAction
            title="Beacon"
            outlined
            prominent
            icon={
              <Radio size={18} color={tokens.availability.available.color} />
            }
            stretch
            tone={tokens.availability.available}
            onPress={() => plan()}
          />
        </View>
      </View>
    </View>
  ) : null;
  const row = (friend: SocialFriend) => (
    <SocialFriendRow
      key={friend.id}
      friend={friend}
      selected={selectedForPlanning.has(friend.id)}
      now={now}
      openProfile={openProfile}
      openDetail={setDetailId}
      toggle={toggle}
    />
  );
  const detailSheet = (
    <StatusViewer
      personId={detail?.id ?? null}
      visible={!!detail}
      onClose={() => setDetailId(null)}
      onDismiss={() => {
        const action = afterDetail.current;
        afterDetail.current = null;
        action?.();
      }}
      primaryAction={detail && eligible.has(detail.id) ? (
        <Button title="Plan Together" icon={<CalendarPlus size={17} color={colors.onAccent} />} onPress={() => {
          afterDetail.current = () => plan([detail.id]);
          setDetailId(null);
        }} />
      ) : undefined}
    >
      {detail && (
        <Button
          title={
            selectedIds.includes(detail.id)
              ? "Remove from plan"
              : "Select for planning"
          }
          onPress={() => {
            toggle(detail.id);
            setDetailId(null);
          }}
        />
      )}
    </StatusViewer>
  );
  return {
    friends,
    scoped,
    filtered,
    browse,
    updateBrowse,
    now,
    available,
    inBeacons,
    loading,
    row,
    action,
    detailSheet,
    error,
    userId,
    selectedIds,
    eligible,
    clearPlanning,
    plan,
    ping,
    toggle,
    openDetail: setDetailId,
  };
}

/** Each title has one place; shared notes remain independent of activity context. */
function FriendContext({
  friend,
}: {
  friend: SocialFriend;
}) {
  const { colors, tokens } = useDesignTheme();
  const beacon = friend.currentBeacon?.activity ?? friend.beacon;
  const activityTitle = beacon?.title ?? friend.currentActivityTitle;
  const differentTitle = activityTitle && activityTitle !== friend.statusText;
  const attachment = friend.attachment;
  return (
    <View style={{ gap: 2 }}>
      {!!friend.statusText && (
        <Text
          numberOfLines={2}
          style={{ color: colors.textSecondary, ...tokens.type.caption }}
        >
          {friend.statusText}
        </Text>
      )}
      {beacon ? (
        <Text
          numberOfLines={2}
          style={{
            color: colors.accent,
            ...tokens.type.caption,
          }}
        >
          In a Beacon{differentTitle ? " · " + activityTitle : ""}
          {" · Happening now"}
        </Text>
      ) : differentTitle ? (
        <Text
          numberOfLines={2}
          style={{ color: colors.textSecondary, ...tokens.type.caption }}
        >
          Activity · {activityTitle}
        </Text>
      ) : null}
      {attachment &&
      attachment.id !== beacon?.id &&
      attachment.title !== friend.statusText &&
      attachment.title !== activityTitle ? (
        <Text
          numberOfLines={1}
          style={{ color: colors.accent, ...tokens.type.caption }}
        >
          {attachment.type === "vote" ? "Vote Council" : attachment.type} ·{" "}
          {attachment.title}
        </Text>
      ) : null}
      {friend.ping &&
      friend.ping.id !== attachment?.id &&
      friend.ping.title !== friend.statusText &&
      friend.ping.title !== activityTitle ? (
        <Text
          numberOfLines={1}
          style={{ color: colors.accent, ...tokens.type.caption }}
        >
          Ping · {friend.ping.title}
        </Text>
      ) : null}
    </View>
  );
}

export function SocialFriendRow({
  friend,
  selected,
  now,
  openProfile,
  openDetail,
  toggle,
}: {
  friend: SocialFriend;
  selected: boolean;
  now: number;
  openProfile: (id: string) => void;
  openDetail: (id: string) => void;
  toggle: (id: string) => void;
}) {
  const { colors, tokens } = useDesignTheme();
  const { showAvatars } = usePreferences();
  const status =
    tokens.availability[
      friend.availability === "ending-soon" ? "endingSoon" : friend.availability
    ];
  return (
    <View
      testID={"social-friend-" + friend.id}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        minHeight: 72,
        paddingVertical: 8,
        paddingHorizontal: 6,
        marginVertical: 2,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: selected
          ? tokens.availability.available.color
          : "transparent",
        backgroundColor: selected
          ? tokens.availability.available.tint
          : "transparent",
      }}
    >
      {showAvatars && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"View " + friend.name + "'s profile"}
          onPress={() => openProfile(friend.id)}
          style={{
            minWidth: 44,
            minHeight: 44,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <ProfileAvatar profile={friend.profile} size={40}
            status={friend.availability === "unknown" ? undefined : friend.availability} />
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Open " + friend.name + "'s shared status"}
        onPress={() => openDetail(friend.id)}
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: 44,
          gap: 2,
          justifyContent: "center",
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            color: colors.textPrimary,
            ...tokens.type.secondary,
            fontWeight: "600",
          }}
        >
          {friend.name}
        </Text>
        <Text
          testID={"availability-badge-" + friend.id}
          accessibilityLabel={"Availability: " + status.label}
          style={{
            ...tokens.type.caption,
            color: friend.availability === "available" || friend.availability === "ending-soon" ? status.color : colors.textSecondary,
          }}
        >
          {availabilityLabel(friend, now)}
        </Text>
        <FriendContext friend={friend} />
      </Pressable>
      <HomeAction
        title={selected ? "✓ Added" : "Plan"}
        icon={selected ? undefined : <CalendarPlus size={15} color={colors.textSecondary} />}
        outlined
        label={
          (selected ? "Deselect " : "Select ") + friend.name + " for planning"
        }
        selected={selected}
        primary={selected}
        tone={{
          color: selected
            ? tokens.availability.available.onColor
            : colors.textSecondary,
          tint: selected ? tokens.availability.available.color : "transparent",
        }}
        onPress={() => toggle(friend.id)}
      />
    </View>
  );
}

function FriendCard({ friend, displayName, now, width, list, glance, color, selection, onPress, onOpenActivity }: {
  friend: SocialFriend;
  displayName: string;
  now: number;
  width?: number;
  list: boolean;
  glance: boolean;
  color?: string;
  selection?: { checked: boolean; disabled: boolean; toggle: () => void };
  onPress: () => void;
  onOpenActivity: () => void;
}) {
  const { colors, tokens } = useDesignTheme();
  const { data } = useBeacon();
  const { showAvatars } = usePreferences();
  const looks = data.equipped_looks?.[friend.id];
  const accessibleName = displayName.startsWith("@") ? friend.name + " " + displayName : friend.name;
  const label = homeFriendAvailability(friend, now);
  const tone = tokens.availability[friend.availability === "ending-soon" ? "endingSoon" : friend.availability];
  const availability = label ? (
    <Text testID={"availability-badge-" + friend.id} accessibilityLabel={label} numberOfLines={list ? 1 : 2}
      style={{ ...tokens.type.caption, fontWeight: "600", color: tone.color, flexShrink: 1 }}>
      {list ? label : label.replace(/ (AM|PM)$/i, "\u00a0$1")}
    </Text>
  ) : null;
  const avatar = showAvatars ? (
    <ProfileAvatar profile={friend.profile} size={glance ? 34 : 38}
      status={friend.availability === "unknown" ? undefined : friend.availability} />
  ) : null;
  const avatarStyle = { minWidth: 44, minHeight: 44, alignSelf: "center", justifyContent: "center", marginRight: 6 } as const;
  const infoStyle = { flex: 1, minHeight: 44, justifyContent: list ? "center" : "flex-start", gap: list ? 4 : 2 } as const;
  const summary = (
    <>
      {!list && avatar && (
        <View style={{ minHeight: glance ? 40 : 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          {avatar}
          {!selection && <RowChevron compact color={colors.textSecondary} />}
        </View>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Text numberOfLines={list ? 1 : 2} style={{ flexShrink: 1, ...tokens.type.secondary, color: colors.textPrimary, fontWeight: "700" }}>
          {displayName}
        </Text>
        {friend.starred && <Star size={11} color={personMarkerBadges.favorite.color} fill={personMarkerBadges.favorite.color} aria-hidden />}
        {list && <View style={{ flex: 1, minWidth: 4 }} />}
        {list && availability}
        {list && !selection && <RowChevron compact color={colors.textSecondary} />}
      </View>
      {!list && availability}
      {glance && !availability && <Text numberOfLines={1} style={{ ...tokens.type.caption, color: colors.textSecondary }}>
        {friend.statusText || "View status"}
      </Text>}
      {!glance && !!friend.statusText && <Text numberOfLines={list || friend.activityPreview ? 1 : 2} style={{
        ...tokens.type.caption, color: colors.textSecondary, marginTop: list ? 0 : 3,
        backgroundColor: rewardTint(looks?.status), borderRadius: 4,
      }}>
        {friend.statusText}
      </Text>}
    </>
  );
  const hint = [label, friend.statusText, friend.starred ? "Favorite" : null,
    selection || glance ? friend.activityPreview?.title : null].filter(Boolean).join(". ") || undefined;
  const cardContent = (
    <>
      {!looks?.profile_card && !list && friend.availability !== "unknown" && (
        <View pointerEvents="none" style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 16 }}>
          <View style={{ width: 104, height: 104, position: "absolute", left: -26, top: -38, borderRadius: 52, backgroundColor: tone.tint }} />
        </View>
      )}
      <CollectionArt item={looks?.profile_card} size={list ? 48 : 56} />
      {list && avatar && (selection ? (
        <View style={avatarStyle}>{avatar}</View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={"View " + accessibleName}
          onPress={onPress} style={avatarStyle}>{avatar}</Pressable>
      ))}
      <View style={{ flex: 1, minWidth: 0 }}>
        {selection ? (
          <View style={infoStyle}>{summary}</View>
        ) : (
          <Pressable testID={"social-friend-" + friend.id} accessibilityRole="button"
            accessibilityLabel={"Open " + accessibleName + "'s shared status"} accessibilityHint={hint}
            onPress={onPress} style={({ pressed }) => [infoStyle, pressed && { opacity: 0.65 }]}>
            {summary}
          </Pressable>
        )}
        {!glance && friend.activityPreview ? (
          <View style={{ marginTop: 4, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row" }}>
            <PeopleActivityLine activity={friend.activityPreview} now={now} color={color}
              list={list} onPress={selection ? undefined : onOpenActivity} />
          </View>
         ) : null}
      </View>
      {selection && (
        <View testID="people-selection-indicator" pointerEvents="none" style={{
          width: 19, height: 19, borderRadius: 10, borderWidth: 1.5,
          alignItems: "center", justifyContent: "center",
          borderColor: selection.checked ? colors.accent : colors.textSecondary,
          backgroundColor: selection.checked ? colors.accent : undefined,
          opacity: selection.disabled ? 0.4 : 1,
          ...(list ? { alignSelf: "center", marginLeft: 7 } : { position: "absolute", top: 9, right: 9 }),
        }}>
          {selection.checked && <Check size={13} color={colors.onAccent} strokeWidth={2.5} aria-hidden />}
        </View>
      )}
    </>
  );
  const cardStyle = {
    width, minHeight: list ? 90 : glance ? 94 : 132, flexGrow: 1, borderRadius: 16,
    borderWidth: selection?.checked ? 1 : 0, borderColor: selection?.checked ? colors.accent : colors.border,
    backgroundColor: selection?.checked ? colors.surfaceSelected : rewardTint(looks?.profile_card) ?? colors.surface,
    flexDirection: list ? "row" : "column", paddingHorizontal: list ? 12 : 9, paddingBottom: list ? 0 : 5,
    paddingTop: list ? 0 : selection && !showAvatars ? 30 : 7,
  } as const;
  return selection ? (
    <Pressable testID="your-people-card" accessibilityRole="checkbox" accessibilityLabel={accessibleName}
      accessibilityHint={hint} accessibilityState={{ checked: selection.checked, disabled: selection.disabled }}
      aria-checked={selection.checked}
      disabled={selection.disabled} onPress={selection.toggle}
      style={({ pressed }) => [cardStyle, pressed && { opacity: 0.76 }]}>
      {cardContent}
    </Pressable>
  ) : (
    <View testID="your-people-card" style={cardStyle}>{cardContent}</View>
  );
}

export function SocialFriendsSection({ inviteInWelcome = false }: { inviteInWelcome?: boolean }) {
  const { colors, tokens } = useDesignTheme();
  const { data, getCurrentData } = useBeacon();
  const { peopleLayout, setPeopleLayout, ready: preferencesReady } = usePreferences();
  const list = peopleLayout === "list";
  const { width: screenWidth, fontScale } = useWindowDimensions();
  const [railWidth, setRailWidth] = useState(() =>
    Math.min(screenWidth, tokens.layout.contentMaxWidth) - 2 * tokens.layout.screenGutter,
  );

  const controller = useSocialFriendsController(true);
  const { friends, scoped, loading, userId, browse, updateBrowse, now } = controller;
  const [expanded, setExpanded] = useState(false);
  const glance = !expanded && !list;
  const markerIdentity = useMemo(() => glance ? undefined : prepareMapIdentity(data, userId), [data, userId, glance]);
  const free = friends.filter((friend) => ["available", "ending-soon"].includes(friend.availability)).length;
  const favorites = friends.filter((friend) => friend.starred).length;
  const inBeacons = friends.filter((friend) => friend.currentBeacon || friend.beacon).length;
  const filters = [
    { label: "All", count: friends.length, scope: "friends", filter: "All" },
    { label: "Free", count: free, scope: "friends", filter: "Available" },
    { label: "Favorites", count: favorites, scope: "favorites", filter: "All" },
    { label: "In Beacons", count: inBeacons, scope: "friends", filter: "In a Beacon" },
  ] as const;
  const [visit, setVisit] = useState(0);
  const [listExpanded, setListExpanded] = useState(false);
  const [planning, setPlanning] = useState(false);
  const selected = new Set(controller.selectedIds.filter((id) => controller.eligible.has(id)));
  useFocusEffect(
    useCallback(() => {
      setVisit((value) => value + 1);
    }, []),
  );
  // Retain IDs only, never stale status/profile objects. Scope and visit reset ranking.
  const orderKey = userId + ":" + browse.scope + ":" + visit;
  const [order, setOrder] = useState(() => ({
    key: orderKey,
    ids: scoped.map((friend) => friend.id),
  }));
  const current = useMemo(() => new Map(scoped.map((friend) => [friend.id, friend])), [scoped]);
  const retained =
    order.key === orderKey ? order.ids.filter((id) => current.has(id)) : [];
  const retainedSet = new Set(retained);
  const orderedIds = [
    ...retained,
    ...scoped
      .filter((friend) => !retainedSet.has(friend.id))
      .map((friend) => friend.id),
  ];
  if (
    order.key !== orderKey ||
    order.ids.length !== orderedIds.length ||
    order.ids.some((id, index) => id !== orderedIds[index])
  ) {
    setOrder({ key: orderKey, ids: orderedIds });
  }
  const allowed = useMemo(() => new Set(
    (browse.filter === "All" ? scoped : filterSocialFriends(friends, data, userId, { ...browse, query: "" })).map((friend) => friend.id),
  ), [browse, data, friends, scoped, userId]);
  const ordered = prioritizeFreeFriends(orderedIds.filter((id) => allowed.has(id)).map((id) => current.get(id)!));
  if (!list) ordered.sort((a, b) => Number(!!b.activityPreview) - Number(!!a.activityPreview));
  const displayNames = useMemo(() => {
    const first = (name: string) => name.trim().split(/\s+/)[0];
    const firstNames = new Map<string, number>();
    const fullNames = new Map<string, number>();
    for (const { name } of friends) {
      const short = first(name).toLowerCase();
      const full = name.trim().toLowerCase();
      firstNames.set(short, (firstNames.get(short) ?? 0) + 1);
      fullNames.set(full, (fullNames.get(full) ?? 0) + 1);
    }
    return new Map(friends.map(({ id, name, profile }) => {
      const short = first(name);
      const duplicate = (fullNames.get(name.trim().toLowerCase()) ?? 0) > 1;
      return [id, duplicate && profile?.username ? "@" + profile.username
        : list || (firstNames.get(short.toLowerCase()) ?? 0) > 1 ? name : short];
    }));
  }, [friends, list]);
  // Leave a sliver of the next card without shrinking either avatar control.
  const baseWidth = glance ? 88 : 104;
  const minimumWidth = Math.min(164, Math.max(baseWidth, Math.round(baseWidth * fontScale)));
  const separateSelf = ordered.length > 1 && railWidth < 3 * minimumWidth + 16;
  const compactSelf = list || !ordered.length || separateSelf;
  const columns = ordered.length === 1 || separateSelf ? 2 : 3;
  const cardCount = ordered.length + Number(!compactSelf);
  const narrow = cardCount > columns && railWidth + 8 < columns * (minimumWidth + 8) + 28;
  const peek = cardCount <= columns ? 0 : narrow ? 55 : 28;
  const visibleColumns = narrow ? columns - 1 : columns;
  const cardWidth = Math.max(minimumWidth, Math.floor((railWidth + 8 - peek) / visibleColumns) - 8);
  const comparing = planning ? friends.filter(friend => selected.has(friend.id)) : [];
  const overlap = sharedWindow(comparing, now);
  const formatEnd = (until: number) => new Date(until).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const selfCard = userId && data.viewer_id === userId ? (
    <View testID="your-people-self" style={{
      width: compactSelf ? undefined : cardWidth, minHeight: compactSelf ? 90 : glance ? 94 : 132,
      flexGrow: 1, borderRadius: 16,
      backgroundColor: rewardTint(data.equipped_looks?.[userId]?.profile_card) ?? colors.surfaceSelected,
    }}>
      <CollectionArt item={data.equipped_looks?.[userId]?.profile_card} size={compactSelf ? 48 : 56} />
      <SharedStatusControl card={compactSelf ? "list" : glance ? "glance" : "carousel"} />
    </View>
  ) : null;
  const renderFriend = (item: SocialFriend) => (
    <FriendCard
      key={item.id}
      friend={item}
      displayName={displayNames.get(item.id) ?? item.name}
      now={now}
      width={list ? undefined : cardWidth}
      list={list}
      glance={glance}
      selection={planning ? {
        checked: selected.has(item.id),
        disabled: !controller.eligible.has(item.id),
        toggle: () => controller.toggle(item.id),
      } : undefined}
      color={markerIdentity && item.activityPreview?.kind === "beacon"
        ? beaconMarkerColor(beaconMarkerState(data, item.activityPreview.beacon, markerIdentity, now)) : undefined}
      onOpenActivity={() => {
        const snapshot = getCurrentData();
        const displayed = item.activityPreview;
        if (!snapshot || !userId || !displayed) return;
        const fresh = socialFriends(snapshot, userId, Date.now(), true, item.id)[0]?.activityPreview;
        if (!fresh || fresh.kind !== displayed.kind || fresh.id !== displayed.id) return;
        if (fresh.kind === "beacon") router.push({ pathname: "/activity/[id]", params: { id: fresh.id } });
        else if (fresh.kind === "personal") controller.openDetail(item.id);
        else router.push(planningDestination(fresh.id));
      }}
      onPress={() => controller.openDetail(item.id)}
    />
  );
  const emptyFriends = inviteInWelcome ? null : !loading && !friends.length ? (
    <HomeAction title="Find a friend" icon={<UserPlus size={18} color={colors.onAccent} />}
      primary prominent stretch onPress={() => router.push("/find-friends")} />
  ) : (
    <View style={{ gap: 4 }}>
      <Txt muted>
        {loading
          ? "Loading your people…"
          : browse.scope === "favorites"
              ? "No favorites yet."
              : "No friends match this filter."}
      </Txt>
      {!loading && (
        <HomeAction
          title="View All Friends"
          plain
          onPress={() => updateBrowse({ scope: "friends", filter: "All" })}
        />
      )}
    </View>
  );
  return (
    <View testID="friends-right-now" style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: 5 }}>
        <Text accessibilityRole="header" style={{ color: colors.textPrimary, fontSize: 16, fontWeight: "700", letterSpacing: -0.45, marginRight: "auto" }}>Your People</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={userId ? `See all ${friends.length} ${friends.length === 1 ? "friend" : "friends"}` : "See all friends"}
          onPress={() => router.push("/friends")}
          style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, opacity: pressed ? 0.65 : 1 })}
        >
          <Text style={{ ...tokens.type.caption, color: colors.accent, fontWeight: "600" }}>All friends</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="People options"
          accessibilityHint="Show or hide status notes, filters and planning controls"
          accessibilityState={{ expanded }}
          onPress={() => { setPlanning(false); setExpanded(!expanded); }}
          style={({ pressed }) => ({ minHeight: 44, minWidth: 52, flexDirection: "row", gap: 4, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.65 : 1 })}
        >
          {expanded ? <ChevronUp size={14} color={colors.accent} /> : <SlidersHorizontal size={14} color={colors.accent} />}
          <Text style={{ ...tokens.type.caption, color: colors.accent, fontWeight: "600" }}>View</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Find time"
          onPress={() => router.push("/overlap" as Href)}
          style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, opacity: pressed ? 0.65 : 1 })}>
          <Text style={{ ...tokens.type.caption, color: colors.accent, fontWeight: "700" }}>Find time</Text>
        </Pressable>
      </View>
      {expanded && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexWrap: "wrap", justifyContent: "space-between" }}>
        {userId && (!!friends.length || planning) && (
          <HomeAction title={planning ? "Cancel" : "Plan"}
            label={planning ? "Cancel planning" : "Plan with friends"}
            icon={planning ? undefined : <CalendarPlus size={17} color={colors.accent} />}
            header="plan" plain selected={planning}
            onPress={() => setPlanning((active) => !active)} />
        )}
        {userId && !!friends.length && (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {([
              { value: "carousel", label: "Horizontal cards", Icon: Columns2 },
              { value: "list", label: "Vertical list", Icon: LayoutList },
            ] as const).map(({ value, label, Icon }) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: peopleLayout === value }}
                aria-pressed={peopleLayout === value}
                disabled={!preferencesReady}
                onPress={() => {
                  setListExpanded(false);
                  setPeopleLayout(value);
                }}
                style={({ pressed }) => ({
                  width: 44, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center",
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <View style={{ width: 38, height: 30, borderRadius: 7, alignItems: "center", justifyContent: "center",
                  backgroundColor: peopleLayout === value ? colors.surfaceSelected : undefined }}>
                  <Icon size={18} color={peopleLayout === value ? colors.accent : colors.textSecondary} aria-hidden />
                </View>
              </Pressable>
            ))}
          </View>
        )}
        </View>
      )}
      {!userId ? (
        <LoginToUse destination="/activities" preview="friends" detail="Log in to see friends and make plans together." resumeCurrentPage />
      ) : <>
      {planning && (
        <View testID="people-planning-actions" style={{
          flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6,
          paddingHorizontal: 9, borderRadius: 12, backgroundColor: colors.surfaceRaised,
        }}>
          <Text accessibilityLiveRegion="polite" style={{ ...tokens.type.caption, color: colors.textPrimary, fontWeight: "700", flexGrow: 1 }}>
            {selected.size ? `${selected.size} selected` : "Select friends for a Beacon"}
          </Text>
          {selected.size ? (
            <>
              <HomeAction title="Clear" label="Clear selection" plain onPress={controller.clearPlanning} />
              <HomeAction title="Beacon" primary onPress={() => controller.plan([...selected])} />
            </>
          ) : (
            <HomeAction title="Ping friends" plain
              icon={<Radar size={16} color={colors.accent} />} onPress={controller.ping} />
          )}
        </View>
      )}
      {!!friends.length && (expanded || browse.scope !== "friends" || browse.filter !== "All") && <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, alignItems: "center" }}>
        {filters.map(({ label, count, scope, filter }) => {
          const selected = browse.scope === scope && browse.filter === filter;
          return (
            <NavigationFilterChip key={label} label={label}
              accessibilityLabel={label === "All" ? label : `${label} · ${count}`} selected={selected}
              onPress={() => {
                setListExpanded(false);
                updateBrowse({ scope, filter });
              }} />
          );
        })}
      </ScrollView>}
      {!list && separateSelf && selfCard}
      {list || !ordered.length ? (
        <View testID="your-people-list" style={{ gap: 8, paddingTop: 2, paddingBottom: 4 }}>
          {selfCard}
          {ordered.length ? ordered.slice(0, listExpanded ? 6 : 3).map(renderFriend) : emptyFriends}
          {ordered.length > 3 && (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: listExpanded }}
              onPress={() => setListExpanded((expanded) => !expanded)}
              style={({ pressed }) => ({
                minHeight: 44, paddingHorizontal: 9, gap: 6, flexDirection: "row", alignItems: "center",
                alignSelf: "flex-start", opacity: pressed ? 0.65 : 1,
              })}
            >
              <Text style={{ ...tokens.type.secondary, color: colors.accent, fontWeight: "600" }}>
                {listExpanded ? "Show fewer" : "Show more"}
              </Text>
              {listExpanded
                ? <ChevronUp size={15} color={colors.accent} aria-hidden />
                : <ChevronDown size={15} color={colors.accent} aria-hidden />}
            </Pressable>
          )}
        </View>
      ) : <FlatList
        key={userId + ":" + browse.scope + ":" + browse.filter}
        testID="your-people-carousel"
        onLayout={(event) => setRailWidth(event.nativeEvent.layout.width)}
        horizontal
        data={ordered}
        ListHeaderComponent={separateSelf ? null : selfCard}
        keyExtractor={(friend) => friend.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + 8}
        decelerationRate="fast"
        initialNumToRender={2}
        maxToRenderPerBatch={6}
        windowSize={3}
        contentContainerStyle={{ alignItems: "stretch", gap: 8, paddingTop: 2, paddingBottom: 4 }}
        renderItem={({ item }) => renderFriend(item)}
      />}
      {planning && comparing.length > 0 && (
        <View testID="availability-comparison" style={{ gap: 8, padding: 12, backgroundColor: colors.surface, borderRadius: 16 }}>
          <Text accessibilityLiveRegion="polite" style={{ ...tokens.type.secondary, color: colors.textPrimary, fontWeight: "700" }}>
            {!overlap ? "No shared free time right now" : overlap.until ? `Free until ${formatEnd(overlap.until)}` : "Free now"}
          </Text>
          {comparing.slice(0, 5).map(friend => {
            const end = sharedWindow([friend], now)?.until;
            return (
              <View key={friend.id} style={{ gap: 4 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <Text numberOfLines={1} style={{ flex: 1, color: colors.textPrimary, ...tokens.type.compact }}>{friend.name}</Text>
                  <Text style={{ maxWidth: "60%", color: colors.textSecondary, ...tokens.type.caption }}>
                    {homeFriendAvailability(friend, now) || "Not shared"}
                  </Text>
                </View>
                {!!end && <View aria-hidden style={{ backgroundColor: colors.surfaceRaised, height: 5, borderRadius: 3 }}>
                  <View style={{ width: `${Math.min(100, (end - now) * 100 / (4 * 60 * 60 * 1000))}%`, height: 5, borderRadius: 3, backgroundColor: tokens.availability.available.color }} />
                </View>}
              </View>
            );
          })}
          <Text style={{ color: colors.textSecondary, ...tokens.type.caption }}>
            {comparing.length > 5 ? `Showing 5 of ${comparing.length}. ` : ""}
            {comparing.slice(0, 5).some(friend => sharedWindow([friend], now)?.until)
              ? "Shared free time · Next 4 hours" : "Based on shared status only"}
          </Text>
        </View>
      )}
      {!!controller.error && (
        <Text accessibilityRole="alert" style={{ color: colors.danger }}>
          {controller.error}
        </Text>
      )}
      {controller.detailSheet}
      </>}
    </View>
  );
}
