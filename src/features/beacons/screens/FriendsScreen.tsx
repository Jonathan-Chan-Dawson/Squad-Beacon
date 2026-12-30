import { NavigationFilterChip, PrimaryTab } from "@/src/shared/NavigationTabs";
import { SemanticEmpty } from "@/src/features/onboarding/OnboardingUI";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { ArrowLeft, ChevronDown, Clock3, HeartHandshake, List, Search, UserPlus, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDesignTheme, useReducedMotion } from "@/src/shared/design-system";
import { useBeacon } from "@/src/shared/store";
import { matchesSearch } from "@/src/shared/search";
import { SocialChoiceRow } from "@/src/shared/SocialChoiceRow";
import { CommunityAvatar } from "@/src/features/people/components/CommunityAvatar";
import { PrivateListsSheet } from "@/src/features/people/components/PrivateListsSheet";
import { filteredFriendIds } from "@/src/features/people/friendGroupFilters";
import {
  recipientCategory,
  recipientKey,
  selectableSocialGroups,
  socialCategories,
  type SocialCategory,
} from "@/src/features/people/socialSelection";
import { ChatKeyboardFrame } from "@/src/features/messages/ChatKeyboard";
import { HomeAction } from "../components/HomeAction";
import { useSocialFriendsController } from "../components/feed/SocialFriendsSection";
import { filterSocialFriends } from "../socialFriends";
import { setPlanningSelection } from "../socialPlanningSession";
import {
  friendsScrollOffset,
  rememberFriendsScrollOffset,
} from "../friendsBrowseSession";
import type { SocialFriend } from "../socialFriends";

export default function FriendsScreen() {
  const { colors, tokens } = useDesignTheme();
  const { data } = useBeacon();
  const insets = useSafeAreaInsets();
  const controller = useSocialFriendsController();
  const { friends, filtered, available, loading, userId, selectedIds, browse, updateBrowse } =
    controller;
  const [category, setCategory] = useState<SocialCategory>("All");
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(true);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [shownGroups, setShownGroups] = useState(8);
  const [shownMembers, setShownMembers] = useState(8);
  const [listsOpen, setListsOpen] = useState(false);
  const list = useRef<FlatList<SocialFriend>>(null);
  const [initialOffset] = useState(() => friendsScrollOffset(userId));
  const restore = useRef({
    target: initialOffset,
    pending: true,
    content: 0,
    height: 0,
    atEnd: false,
  });
  const restoreScroll = useCallback(() => {
    if (
      !restore.current.pending ||
      !restore.current.content ||
      !restore.current.height
    )
      return;
    const offset = Math.min(
      restore.current.target,
      Math.max(0, restore.current.content - restore.current.height),
    );
    list.current?.scrollToOffset({ offset, animated: false });
    // Initial virtualization may measure only the first batch. Keep restoring
    // as the estimated content grows; only clamp permanently at the real end.
    restore.current.pending =
      offset < restore.current.target && !restore.current.atEnd;
  }, [restore]);
  useFocusEffect(
    useCallback(() => {
      restore.current.target = friendsScrollOffset(userId);
      restore.current.pending = true;
      restore.current.atEnd = false;
      restoreScroll();
    }, [restore, restoreScroll, userId]),
  );
  const previousBrowse = useRef(browse);
  useEffect(() => {
    if (previousBrowse.current !== browse) {
      previousBrowse.current = browse;
      restore.current.pending = false;
      list.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [browse, restore]);
  const inBeacons = controller.inBeacons;
  const showFriends = category === "All" || category === "Friends";
  const showGroups =
    category !== "Friends" && (category !== "All" || groupsOpen);
  const allowedGroups = useMemo(() => selectableSocialGroups(data, userId)
    .filter(
      (group) =>
        category === "All" || recipientCategory[group.kind] === category,
    ), [category, data, userId]);
  const query = browse.query.trim();
  const needsGroupDetails = showGroups || (category === "All" && !!query);
  // Only snapshot changes can change eligibility. Search edits reuse these memberships.
  const eligibleGroups = useMemo(() => needsGroupDetails
    ? allowedGroups.map((group) => ({ group, eligible: filteredFriendIds(data, userId, { group }) }))
    : [], [allowedGroups, data, needsGroupDetails, userId]);
  const groups = useMemo(() => {
    if (!needsGroupDetails) return [];
    const baseFriends = filterSocialFriends(friends, data, userId, {
      query: "",
      filter: browse.filter,
      scope: browse.scope,
    });
    const matchingFriends = query ? new Set(baseFriends.filter((friend) =>
      matchesSearch(
        query,
        friend.name,
        friend.statusText,
        friend.currentActivityTitle ?? "",
        friend.currentBeacon?.activity.title ?? friend.beacon?.title ?? "",
      ),
    ).map((friend) => friend.id)) : null;
    return eligibleGroups.map(({ group, eligible }) => {
      const nameMatches = !query || matchesSearch(query, group.name);
      const members = baseFriends.filter((friend) =>
        eligible.has(friend.id) && (nameMatches || matchingFriends?.has(friend.id)),
      );
      return { ...group, members, nameMatches };
    })
    .filter((group) => group.nameMatches || group.members.length > 0);
  }, [eligibleGroups, browse.filter, browse.scope, data, friends, needsGroupDetails, query, userId]);
  const groupCount = needsGroupDetails ? groups.length : allowedGroups.length;
  const listName = data.lists.find(
    (item) => item.id === browse.scope.slice(7) && item.owner_id === userId,
  )?.name;
  const friendControls = (
    <View style={{ gap: 2 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 4 }}
      >
        <NavigationFilterChip
          label="All Friends"
          selected={browse.scope === "friends" && browse.filter === "All"}
          onPress={() => {
            setCategory("Friends");
            setFriendsOpen(true);
            updateBrowse({ scope: "friends", filter: "All", query: "" });
          }}
        />
        <NavigationFilterChip
          label="Favorites"
          selected={browse.scope === "favorites"}
          onPress={() =>
            updateBrowse({
              scope: browse.scope === "favorites" ? "friends" : "favorites",
            })
          }
        />
        {(["Available", "In a Beacon"] as const).map((value) => (
          <NavigationFilterChip
            key={value}
            label={value}
            selected={browse.filter === value}
            onPress={() =>
              updateBrowse({ filter: browse.filter === value ? "All" : value })
            }
          />
        ))}
        <HomeAction
          title={`Select all shown (${filtered.length})`}
          label={`Select all shown (${filtered.length})`}
          disabled={!filtered.length}
          onPress={() =>
            setPlanningSelection(userId, [
              ...selectedIds,
              ...filtered.map((friend) => friend.id),
            ])
          }
          plain
        />
        {browse.scope.startsWith("custom:") ? (
          <HomeAction
            title={`${listName ?? "Private list"} \u00d7`}
            label="Clear list"
            onPress={() => updateBrowse({ scope: "friends" })}
            plain
          />
        ) : null}
      </ScrollView>
    </View>
  );
  const groupRows = showGroups ? (
    <View>
      {groups.slice(0, shownGroups).map((group) => {
        const key = recipientKey(group);
        const expanded = expandedGroup === key;
        return (
          <View
            key={key}
            style={
              expanded
                ? {
                    backgroundColor: colors.surfaceRaised,
                    borderRadius: 12,
                    paddingHorizontal: 6,
                  }
                : undefined
            }
          >
            <SocialChoiceRow
              label={group.name}
              detail={`${group.members.length} eligible friends`}
              icon={<CommunityAvatar type={group.kind} size={32} />}
              accessibilityLabel={`Filter friends in ${group.name}`}
              browse
              expanded={expanded}
              onPress={() => {
                setExpandedGroup(expanded ? null : key);
                setShownMembers(8);
              }}
            />
            {expanded && (
              <View style={{ paddingLeft: 12, paddingBottom: 6 }}>
                {group.members.slice(0, shownMembers).map(controller.row)}
                {group.members.length > shownMembers && (
                  <HomeAction
                    title="Show more friends"
                    onPress={() => setShownMembers((value) => value + 8)}
                  />
                )}
                {!group.members.length && (
                  <Text style={{ color: colors.textSecondary, padding: 10 }}>
                    No eligible friends in this group.
                  </Text>
                )}
              </View>
            )}
          </View>
        );
      })}
      {groups.length > shownGroups && (
        <HomeAction
          title="Show more groups"
          onPress={() => setShownGroups((value) => value + 8)}
        />
      )}
      {!groups.length && (
        <Text style={{ color: colors.textSecondary, paddingVertical: 10 }}>
          No matching groups.
        </Text>
      )}
    </View>
  ) : null;
  return (
    <View
      testID="friends-screen"
      style={{ flex: 1, backgroundColor: colors.bg }}
    >
      <View
        style={{
          paddingTop: insets.top,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: tokens.layout.contentMaxWidth,
            alignSelf: "center",
            paddingHorizontal: tokens.layout.screenGutter,
            minHeight: 64,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Beacons"
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/(tabs)/activities")
            }
            style={{
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowLeft size={21} color={colors.textPrimary} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text
              accessibilityRole="header"
              style={{
                color: colors.textPrimary,
                fontSize: 21,
                lineHeight: 26,
                letterSpacing: -0.4,
                fontWeight: "700",
              }}
            >
              Friends
            </Text>
            <Text
              testID="friends-summary"
              style={{ color: colors.textSecondary, ...tokens.type.caption }}
            >
              {friends.length} friends ·{" "}
              <Text style={{ color: tokens.availability.available.color, fontWeight: "600" }}>
                {available} free
              </Text>
              {" · "}
              {inBeacons} in Beacons
            </Text>
          </View>
          <HomeAction
            label="Add friends"
            icon={<UserPlus size={19} color={colors.onAccent} />}
            primary
            prominent
            onPress={() => router.push("/find-friends")}
          />
        </View>
      </View>
      <ChatKeyboardFrame compact>
        <FlatList<SocialFriend>
          key={userId}
          ref={list}
          testID="friends-list"
          style={{ flex: 1 }}
          contentContainerStyle={{
            width: "100%",
            maxWidth: tokens.layout.contentMaxWidth,
            alignSelf: "center",
            paddingHorizontal: tokens.layout.screenGutter,
            paddingTop: 12,
            paddingBottom: 16 + (selectedIds.length ? 0 : insets.bottom),
          }}
          data={showFriends && friendsOpen ? filtered : []}
          extraData={selectedIds}
          keyExtractor={(friend) => friend.id}
          renderItem={({ item }) => controller.row(item)}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentOffset={{ x: 0, y: initialOffset }}
          onLayout={(event) => {
            restore.current.height = event.nativeEvent.layout.height;
            restoreScroll();
          }}
          onContentSizeChange={(_width, height) => {
            restore.current.content = height;
            restoreScroll();
          }}
          onEndReached={() => {
            restore.current.atEnd = true;
            restoreScroll();
          }}
          onEndReachedThreshold={0.1}
          onScrollBeginDrag={() => {
            restore.current.pending = false;
          }}
          onScroll={(event) => {
            if (!restore.current.pending)
              rememberFriendsScrollOffset(
                userId,
                event.nativeEvent.contentOffset.y,
              );
          }}
          scrollEventThrottle={100}
          ListHeaderComponent={
            <View style={{ gap: 4, paddingBottom: 4 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  backgroundColor: colors.surface,
                  borderRadius: 12,
                  paddingLeft: 12,
                  paddingRight: browse.query ? 0 : 12,
                }}
              >
                <Search
                  size={17}
                  color={colors.textSecondary}
                  aria-hidden
                />
                <TextInput
                  accessibilityLabel="Search people and groups"
                  placeholder="Search people and groups"
                  placeholderTextColor={colors.textSecondary}
                  value={browse.query}
                  onChangeText={(query) => updateBrowse({ query })}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 44,
                    color: colors.textPrimary,
                    fontSize: 15,
                  }}
                />
                {!!browse.query && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    onPress={() => updateBrowse({ query: "" })}
                    style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
                  >
                    <X size={18} color={colors.textSecondary} />
                  </Pressable>
                )}
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  minWidth: 0,
                }}
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  testID="friends-primary-tabs"
                  style={{ flex: 1, minWidth: 0 }}
                  contentContainerStyle={{ gap: 4 }}
                >
                  {socialCategories.map((value) => (
                    <PrimaryTab
                      key={value}
                      label={value}
                      selected={category === value}
                      onPress={() => {
                        setCategory(value);
                        setShownGroups(8);
                        if (value === "All")
                          updateBrowse({ filter: "All", scope: "friends" });
                      }}
                    />
                  ))}
                </ScrollView>
                <HomeAction
                  label="Manage Private Lists"
                  onPress={() => setListsOpen(true)}
                  plain
                  selected={browse.scope.startsWith("custom:")}
                  icon={
                    <List
                      size={20}
                      color={
                        browse.scope.startsWith("custom:")
                          ? colors.accent
                          : colors.textSecondary
                      }
                    />
                  }
                />
              </View>

              {showFriends && !query && !selectedIds.length && !!friends.length && userId && data.viewer_id === userId && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <HomeAction
                      title="Overlap"
                      label="Overlap"
                      stretch
                      tone={{ color: colors.success, tint: colors.success + "16" }}
                      icon={<Clock3 size={16} color={colors.success} />}
                      onPress={() => router.push("/overlap")}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <HomeAction
                      title="Double Yes"
                      label="Double Yes"
                      stretch
                      tone={tokens.categories.Creative}
                      icon={<HeartHandshake size={16} color={tokens.categories.Creative.color} />}
                      onPress={() => router.push("/double-yes")}
                    />
                  </View>
                </View>
              )}
              {showFriends && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <FriendsDisclosure
                    title="Friends"
                    count={filtered.length}
                    open={friendsOpen}
                    onPress={() => setFriendsOpen(!friendsOpen)}
                  />
                  {category === "All" && (
                    <FriendsDisclosure
                      title="Groups"
                      count={groupCount}
                      open={groupsOpen}
                      onPress={() => setGroupsOpen(!groupsOpen)}
                    />
                  )}
                </View>
              )}
              {groupRows}
              {showFriends && friendsOpen && friendControls}
            </View>
          }
          ListEmptyComponent={
            !(showFriends && friendsOpen) ? null : loading ? (
              <Text style={{ color: colors.textSecondary, padding: 24 }}>
                Loading your people…
              </Text>
            ) : (
              <SemanticEmpty
                name={friends.length ? "empty.filtered" : "empty.friends"}
                illustration="noFriends"
                density="section"
                action={
                  friends.length
                    ? undefined
                    : {
                        label: "Find Friends",
                        onPress: () => router.push("/find-friends"),
                      }
                }
              />
            )
          }
        />
        {controller.error || selectedIds.length ? (
          <View
            testID="friends-planning-footer"
            style={{
              backgroundColor: colors.bg,
              paddingBottom: Math.max(8, insets.bottom),
              paddingTop: 8,
              paddingHorizontal: tokens.layout.screenGutter,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: tokens.layout.contentMaxWidth,
                alignSelf: "center",
                paddingHorizontal: tokens.layout.screenGutter,
                paddingVertical: 6,
                borderRadius: 16,
                backgroundColor: colors.surface,
                gap: 4,
              }}
            >
              {controller.error ? (
                <Text
                  accessibilityRole="alert"
                  style={{ color: colors.danger }}
                >
                  {controller.error}
                </Text>
              ) : null}
              {controller.action}
            </View>
          </View>
        ) : null}
      </ChatKeyboardFrame>
      <PrivateListsSheet
        visible={listsOpen}
        onClose={() => setListsOpen(false)}
        onSelect={(selection) => {
          updateBrowse({ scope: selection });
        }}
      />
      {controller.detailSheet}
    </View>
  );
}

function FriendsDisclosure({
  title,
  count,
  open,
  onPress,
}: {
  title: string;
  count: number;
  open: boolean;
  onPress: () => void;
}) {
  const { colors } = useDesignTheme();
  const reducedMotion = useReducedMotion();
  const [rotation] = useState(() => new Animated.Value(open ? 1 : 0));
  useEffect(() => {
    const animation = Animated.timing(rotation, {
      toValue: open ? 1 : 0,
      duration: reducedMotion ? 0 : 150,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [open, reducedMotion, rotation]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} (${count})`}
      accessibilityState={{ expanded: open }}
      aria-expanded={open}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
      }}
    >
      <Text
        style={{
          flex: 1,
          color: colors.textPrimary,
          fontSize: 15,
          fontWeight: "600",
        }}
      >
        {title}{" "}
        <Text style={{ color: colors.textSecondary, fontWeight: "400" }}>
          {count}
        </Text>
      </Text>
      <Animated.View
        style={{
          transform: [
            {
              rotate: rotation.interpolate({
                inputRange: [0, 1],
                outputRange: ["-90deg", "0deg"],
              }),
            },
          ],
        }}
      >
        <ChevronDown size={18} color={colors.textSecondary} />
      </Animated.View>
    </Pressable>
  );
}
