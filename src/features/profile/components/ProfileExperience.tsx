import { RowChevron } from "@/src/shared/RowChevron";
import { DiscoveryBeaconCard } from "@/src/features/discovery/DiscoveryBeaconCard";
import { SemanticEmpty } from "@/src/features/onboarding/OnboardingUI";
import { LoginToUse } from "@/src/features/auth/LoginToUse";
import type { LoginPreviewKind } from "@/src/features/auth/loginPreview";
import { openGuestEntry } from "@/src/features/auth/guestEntry";
import {
  LivingActivitySection,
  UpNextCard,
} from "@/src/features/beacons/components/feed/LivingActivitySection";
import React, { useEffect, useRef, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { Postcard } from "@/src/shared/Postcard";
import { findSnapshotRow } from "@/src/shared/snapshotRows";
import { router, type Href } from "expo-router";
import {
  Library,
  CalendarDays,
  Clock3,
  Handshake,
  Palette,
  ChevronRight,
  UserRound,
  Users,
} from "lucide-react-native";
import type { Profile } from "@/src/shared/types";
import { useBeacon } from "@/src/shared/store";
import { rewardsHref, rewardTint } from "@/src/features/beacons/rewardLooks";
import { useNow } from "@/src/shared/useNow";
import { activeAvailability, availabilityColors } from "@/src/features/beacons/availability";
import { useAvailabilityNow } from "@/src/features/beacons/availabilityClock";
import { activityWhen, friendAvailabilityState } from "@/src/shared/domain";
import { Button, Field, Sheet, Txt, useTheme } from "@/src/shared/ui";
import { Skeleton, useReducedMotion } from "@/src/shared/design-system";
import { MotionPressable } from "@/src/shared/MotionPressable";
import { PrimaryTab } from "@/src/shared/NavigationTabs";
import { ProfileAvatar } from "../ProfileAvatar";
import { selectProfileBeacon, type ProfileContentRow } from "../profileContent";
import { useProfileContent } from "../useProfileContent";
import { BeaconTierBadge } from "./BeaconTierBadge";
import { ProfileAlbums, openProfileBeacon } from "./ProfileAlbums";
import { visibleSoloActivity } from "@/src/features/maps/soloActivity";
import {
  StatusBubble,
  StatusViewer,
} from "@/src/features/beacons/components/feed/StatusViewer";
import { SharedStatusControl } from "@/src/features/beacons/components/feed/SharedStatusControl";
import {
  canViewBeaconMeetingDetails,
  selectSharedProfileContexts,
} from "@/src/features/people/previews/personPreview";
import { communityTypeLabel } from "@/src/features/people/components/CommunityCard";
import { canViewProfile } from "../privacy";
import { isApprovedGoing } from "@/src/features/beacons/permissions";
import { BeaconIcon } from "@/src/features/beacons/components/BeaconIcon";
import { getAspirationProgress } from "../aspirations";

export type ProfileTab = "Overview" | "Beacons" | "About";

function ProfileShortcuts({ personId, own }: { personId: string; own: boolean }) {
  const { semanticColors: colors, tokens } = useTheme();
  const entries = own ? [
    { title: "My activity", detail: "Beacons, plans and calendar", icon: CalendarDays, color: colors.accent, href: "/your-activity" },
    { title: "Friends", detail: "Your people and availability", icon: Users, color: colors.success, href: "/friends" },
    { title: "Customize", detail: "Profile art and styles", icon: Palette, color: tokens.categories.Creative.color, href: rewardsHref("profile", personId) },
  ] : [
    { title: "Double Yes", detail: "Pick an activity with a friend", icon: Handshake, color: colors.accent, href: { pathname: "/double-yes", params: { friendId: personId } } },
    { title: "Overlap", detail: "Compare shared free time", icon: Clock3, color: colors.success, href: { pathname: "/overlap", params: { friendId: personId } } },
  ];
  return (
    <View testID="profile-shortcuts">
      {entries.map(({ title, detail, color, icon: Icon, href }, index) => (
        <MotionPressable
          key={title}
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityHint={detail}
          onPress={() => router.push(href as Href)}
          style={({ pressed }) => ({
            flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10,
            minHeight: 60, borderTopColor: colors.border, borderTopWidth: index ? 0.5 : 0,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: color + "20", justifyContent: "center", alignItems: "center" }}>
            <Icon size={18} color={color} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "600", letterSpacing: -0.3 }}>{title}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 17 }}>{detail}</Text>
          </View>
          <RowChevron compact color={colors.textSecondary} />
        </MotionPressable>
      ))}
    </View>
  );
}
function ActivityRow({ row }: { row: ProfileContentRow }) {
  return (
    <View style={{ gap: 4 }}>
      <DiscoveryBeaconCard density="mini" activityId={row.id} title={row.title} category={row.category}
        onDetails={() => openProfileBeacon(row.id)}
        whenLabel={new Date(row.startsAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
        statusLabel={row.status === "cancelled" ? "Cancelled" : row.role === "host" ? "Hosted" : "Joined"}
      />
      {row.hasMemories && (
        <View style={{ alignSelf: "flex-start", marginLeft: 56 }}>
          <Button
            title={`View memories · ${row.title}`}
            secondary
            compact
            onPress={() => openProfileBeacon(row.id, true)}
          />
        </View>
      )}
    </View>
  );
}
function BeaconHistory({ personId }: { personId: string }) {
  const { styles } = useTheme();
  const [query, setQuery] = useState("");
  const upcoming = useProfileContent({
    personId,
    filter: "upcoming",
    pageSize: 6,
  });
  const past = useProfileContent({
    personId,
    filter: "past",
    query,
    pageSize: 6,
  });
  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 8 }}>
        <Text style={styles.h2}>Current & Upcoming</Text>
        {upcoming.loading && <Skeleton height={76} />}
        {upcoming.page?.rows.map((row) => (
          <ActivityRow row={row} key={row.id} />
        ))}
        {!upcoming.loading &&
          !upcoming.error &&
          !upcoming.page?.rows.length && (
            <SemanticEmpty name="empty.upcoming" density="inline" />
          )}
        {upcoming.error && (
          <>
            <Txt muted>{upcoming.error}</Txt>
            <Button
              title="Retry upcoming Beacons"
              secondary
              compact
              onPress={upcoming.retry}
            />
          </>
        )}
        {upcoming.page?.nextCursor && (
          <Button
            title="More upcoming Beacons"
            secondary
            disabled={upcoming.loadingMore}
            onPress={() => void upcoming.more()}
          />
        )}
      </View>
      <View style={{ gap: 10 }}>
        <Text style={styles.h2}>Past Beacons</Text>
        <Field
          label="Search past Beacons"
          value={query}
          onChangeText={setQuery}
          maxLength={80}
        />
        {past.loading && <Skeleton height={144} />}
        {past.page?.rows.map((row) => (
          <ActivityRow row={row} key={row.id} />
        ))}
        {!past.loading && !past.error && !past.page?.rows.length && (
          <Txt muted>
            {query
              ? "No experiences match your search."
              : "Past experiences will appear here, with or without photos."}
          </Txt>
        )}
        {past.error && (
          <>
            <Txt muted>{past.error}</Txt>
            <Button
              title="Retry past Beacons"
              secondary
              compact
              onPress={past.retry}
            />
          </>
        )}
        {past.page?.nextCursor && (
          <Button
            title={past.loadingMore ? "Loading…" : "More past Beacons"}
            secondary
            disabled={past.loadingMore}
            onPress={() => void past.more()}
          />
        )}
      </View>
    </View>
  );
}
function ProfileTags({ values }: { values: string[] }) {
  const { styles, semanticColors: colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
      {values.map((value) => (
        <View
          key={value}
          style={{
            backgroundColor: colors.surfaceSelected,
            maxWidth: "100%",
            borderRadius: 9,
            paddingHorizontal: 9,
            paddingVertical: 6,
          }}
        >
          <Text style={[styles.body, { fontSize: 13, fontWeight: "600" }]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}
export function ProfileExperience({
  profile,
  canPlanTogether = false,
  actions,
  overviewAccessory,
  accessory,
  progression,
  tab,
  onTabChange,
  onAspirationPosition,
}: {
  profile?: Profile;
  canPlanTogether?: boolean;
  actions: React.ReactNode;
  overviewAccessory?: React.ReactNode;
  accessory?: React.ReactNode;
  progression?: React.ReactNode;
  tab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
  onAspirationPosition?: (y: number) => void;
}) {
  const { data, userId } = useBeacon();
  const sectionRoot = useRef<View>(null);
  const aspirationRef = useRef<View>(null);
  const { width: profileWidth } = useWindowDimensions();
  const { styles, semanticColors: colors, tokens } = useTheme();
  const reduced = useReducedMotion();
  const fade = useSharedValue(1);
  useEffect(() => {
    fade.set(reduced ? 1 : 0.88);
    fade.set(withTiming(1, { duration: reduced ? 0 : 160 }));
  }, [tab, reduced, fade]);
  const tabStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const now = useNow();
  const personId = profile?.id ?? "";
  const signature = Array.from(personId).reduce((hash, ch) => (hash * 31 + ch.charCodeAt(0)) >>> 0, 0);
  const identityCategory = (["Social", "Study", "Creative", "Fitness"] as const)[signature % 4];
  const own = !!profile && userId === personId;
  const ownPage = own || !profile;
  const [directory, setDirectory] = useState<
    "friends" | "squads" | "communities" | null
  >(null);
  const [expandedBio, setExpandedBio] = useState(false);
  // Fetch history on first visit, then keep its search and scroll state.
  const [historyOpened, setHistoryOpened] = useState(tab === "Beacons");
  if (tab === "Beacons" && !historyOpened) setHistoryOpened(true);
  const summary = useProfileContent({
    personId,
    filter: "all",
    pageSize: 1,
  });
  const [statusViewerOpen, setStatusViewerOpen] = useState(false);
  const status = profile ? visibleSoloActivity(data, personId, userId, now) : undefined;
  const presence = profile && data.viewer_id === userId ? data.presence?.find((p) => p.owner_id === personId) : undefined;
  const availabilityNow = useAvailabilityNow(Date.parse(presence?.availability_until ?? ""), !!presence);
  const availabilityDetail = activeAvailability(presence, availabilityNow);
  const availability = presence || data.capabilities?.timed_availability
    ? availabilityDetail?.status === "busy" ? "unavailable" : availabilityDetail ? "available" : "unknown"
    : friendAvailabilityState(status, now);
  const available = availability === "available";
  const availabilityColor =
    tokens.availability[
      availability === "ending-soon" ? "endingSoon" : availability
    ].color;
  const featured = profile ? selectProfileBeacon(data, profile, userId, now) : undefined;
  const meetingLabel =
    featured && userId && canViewBeaconMeetingDetails(data, featured.id, userId)
      ? data.places.find((place) => place.activity_id === featured.id)?.label
      : undefined;
  const live =
    !!featured &&
    Date.parse(featured.starts_at) <= now &&
    Date.parse(featured.ends_at) > now;
  const contexts = profile ? selectSharedProfileContexts(data, personId, userId) : [];
  const viewer = data.profiles.find((p) => p.id === userId);
  const sharedInterests = own || !profile
    ? []
    : profile.interests.filter((interest) =>
        viewer?.interests.includes(interest),
      );
  const friendIds = summary.page?.friendIds ?? [];
  // Avoid walking entire social graphs while the directory is closed.
  const squadGroups = directory === "squads" || directory === "communities"
    ? (summary.page?.squadIds ?? []).flatMap((id) => findSnapshotRow(data.squads, "id", id) ?? [])
    : [];
  const attendeeProfiles =
    featured && userId && !(data.is_demo || data.capabilities?.living_activity)
      ? data.profiles
          .filter(
            (p) =>
              (p.id === featured.owner_id ||
                isApprovedGoing(
                  featured,
                  data.rsvps.find(
                    (r) => r.activity_id === featured.id && r.user_id === p.id,
                  ),
                )) && canViewProfile(data, p, userId),
          )
          .slice(0, 3)
      : [];
  const edit = (section?: string) =>
    router.push({
      pathname: "/profile/edit",
      params: section ? { section } : {},
    });
  const loginSection = (title: string, detail: string, preview: LoginPreviewKind) => (
    <View style={{ gap: 8 }}>
      <Text style={styles.h2}>{title}</Text>
      <LoginToUse destination="/profile" params={{ section: tab }} detail={detail} preview={preview} />
    </View>
  );
  function openContext(context: (typeof contexts)[number]) {
    if (context.entityType === "organization")
      router.push({
        pathname: "/organization/[id]",
        params: { id: context.id },
      });
    else if (context.entityType === "space")
      router.push({ pathname: "/space/[id]", params: { id: context.id } });
    else router.push({ pathname: "/squad/[id]", params: { id: context.id } });
  }
  const renderIdentity = (availabilityControl?: React.ReactNode) => (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
      }}
    >
      <View style={{ width: "100%", alignItems: "flex-start", gap: 6 }}>
        {profile && !(data.is_demo || data.capabilities?.living_activity) && (
          <StatusBubble
            personId={profile.id}
            onPress={() => setStatusViewerOpen(true)}
          />
        )}
        {profile ? <MotionPressable
          testID="profile-avatar"
          accessibilityRole="button"
          accessibilityLabel={
            own ? "Edit profile photo" : `${profile.name}'s avatar`
          }
          onPress={own ? () => edit() : undefined}
          disabled={!own}
          style={{
            padding: 3, marginTop: -46, backgroundColor: colors.bg,
            borderRadius: 50,
            borderWidth: 1.5,
            borderColor: tokens.categories[identityCategory].color,
          }}
        >
          <ProfileAvatar
            profile={profile}
            size={profileWidth < 360 ? 60 : 72}
            status={availability}
          />
        </MotionPressable> : (
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center" }}>
            <UserRound size={32} color={colors.textSecondary} />
          </View>
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            {
              fontSize: profileWidth < 360 ? 20 : 23, letterSpacing: -0.5,
              lineHeight: 30,
            },
          ]}
        >
          {profile?.name ?? "Your profile"}
        </Text>
        {profile && (
          <Text style={[styles.muted, { fontSize: 13 }]}>
            @{profile.username}{profile.home ? " · " + profile.home : ""}
          </Text>
        )}
        {own ? (
          !(data.is_demo || data.capabilities?.living_activity) ? (
            <SharedStatusControl profilePill />
          ) : null
        ) : (
          profile && availability !== "unknown" && (
            <View
              style={{
                flexDirection: "row",
                gap: 6,
                alignItems: "center",
                paddingVertical: 5,
              }}
            >
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: availabilityDetail?.color ?? (available ? availabilityColors.available : availability === "unavailable" ? availabilityColors.busy : availabilityColor),
                }}
              />
              <Text
                style={[
                  styles.muted,
                  {
                    flex: 1,
                    color: colors.textPrimary,
                  },
                ]}
              >
                {availabilityDetail?.label ?? (available
                  ? "Available now"
                  : availability === "ending-soon"
                    ? "Wrapping up soon"
                    : "Not available right now")}
              </Text>
            </View>
          )
        )}
        {!own && availabilityDetail?.note ? <Txt muted>{availabilityDetail.note}</Txt> : null}
      </View>
      {accessory}
      {availabilityControl}
    </View>
  );
  return (
    <View ref={sectionRoot} testID="profile-experience" style={{ gap: 10 }}>
      <View
        testID={ownPage ? "profile-identity" : "person-profile-identity"}
        style={{ gap: 8, padding: 4, overflow: "hidden", borderRadius: 18,
          backgroundColor: rewardTint(data.equipped_looks?.[personId]?.profile) ?? "transparent" }}
      >
        {profile && (
          <View style={{ height: profileWidth < 360 ? 94 : 108, marginHorizontal: -4, marginTop: -4, overflow: "hidden", borderRadius: 18 }}>
            <Postcard scene={own ? "sunset" : (["park", "sunset", "twilight"] as const)[signature % 3]} />
          </View>
        )}
        {(data.is_demo || data.capabilities?.living_activity) && own ? (
          <SharedStatusControl
            livingLayout
            identityOnly
            renderIdentity={renderIdentity}
            noteAccessory={progression}
          />
        ) : (
          <>
            {renderIdentity()}
            {own && progression && <View style={{ alignSelf: "flex-end" }}>{progression}</View>}
          </>
        )}
        {profile && !own && <BeaconTierBadge personId={personId} />}
        {profile && (data.is_demo || data.capabilities?.living_activity) && !own && (
          <StatusBubble
            attached
            personId={profile.id}
            onPress={() => setStatusViewerOpen(true)}
          />
        )}
        {profile && <StatusViewer
          personId={personId}
          visible={statusViewerOpen}
          onClose={() => setStatusViewerOpen(false)}
        />}
        {!!profile?.bio && (
          <MotionPressable
            accessibilityRole="button"
            accessibilityLabel={expandedBio ? "Collapse bio" : "Expand bio"}
            onPress={() => setExpandedBio(!expandedBio)}
          >
            <Text
              numberOfLines={expandedBio ? undefined : 2}
              style={[styles.body, { color: colors.textSecondary, fontSize: 14, lineHeight: 20 }]}
            >
              {profile.bio}
            </Text>
          </MotionPressable>
        )}
        {profile && !profile.bio && own && (
          <Button
            title="Add a little about yourself"
            compact
            secondary
            onPress={() => edit()}
          />
        )}
        {sharedInterests.length > 0 && (
          <MotionPressable
            accessibilityRole="button"
            accessibilityLabel="Interests in common"
            onPress={() => onTabChange("About")}
            style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10 }}
          >
            <Users size={17} color={colors.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.muted, { fontSize: 12 }]}>Both into</Text>
              <Text style={styles.body} numberOfLines={2}>{sharedInterests.slice(0, 5).join(" · ")}</Text>
            </View>
            <RowChevron color={colors.textSecondary} />
          </MotionPressable>
        )}
        <View
          style={{ flexDirection: "row", paddingVertical: 5, backgroundColor: colors.surface, borderRadius: 14 }}
          accessibilityLabel="Profile counts"
        >
          {[
            {
              label: ownPage ? "Beacons" : "Visible Beacons",
              count: summary.page?.beaconCount,
              press: () => onTabChange("Beacons"),
            },
            {
              label: ownPage ? "Friends" : "Mutual friends",
              count: summary.page?.friendIds.length,
              press: () =>
                !profile
                  ? openGuestEntry("/squads", "chats", undefined, { peopleLists: "yes" })
                  : own
                  ? router.push({
                      pathname: "/(tabs)/squads",
                      params: { peopleLists: "yes" },
                    })
                  : setDirectory("friends"),
            },
            {
              label: ownPage ? "Squads" : "Shared Squads",
              count: summary.page?.squadIds.length,
              press: () => profile ? setDirectory("squads") : router.push({ pathname: "/squads", params: { section: "Communities" } }),
            },
          ].map((stat, i) => (
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${ownPage ? "your " : ""}${stat.label.toLowerCase()}`}
              key={stat.label}
              onPress={stat.press}
              style={{
                borderLeftWidth: i ? 0.5 : 0, borderLeftColor: colors.border,
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                minHeight: 48,
                gap: 3,
              }}
            >
              <Text style={[styles.h2, { fontVariant: ["tabular-nums"], color: colors.accent }]}>
                {stat.count ?? "—"}
              </Text>
              <Text
                style={[styles.muted, { fontSize: 12, textAlign: "center" }]}
              >
                {stat.label}
              </Text>
            </MotionPressable>
          ))}
        </View>
        {summary.error && (
          <Button
            title="Retry profile counts"
            secondary
            compact
            onPress={summary.retry}
          />
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          {actions}
        </View>
      </View>
      <View
        testID="profile-tabs"
        accessibilityRole="tablist"
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 8,
          borderBottomWidth: 0.5,
          borderBottomColor: colors.border,
        }}
      >
        {(["Overview", "Beacons", "About"] as const).map((value) => (
          <PrimaryTab
            key={value}
            role="tab"
            label={value}
            selected={tab === value}
            onPress={() => onTabChange(value)}
          />
        ))}
      </View>
      <Animated.View style={[{ gap: 22 }, tabStyle]}>
        <View
          style={{ display: tab === "Overview" ? "flex" : "none", gap: 16 }}
        >
          {profile && (own || canPlanTogether) && <ProfileShortcuts own={own} personId={personId} />}
          {profile ? <ProfileAlbums
            personId={profile.id}
            own={own}
            active={tab === "Overview"}
          /> : loginSection("Albums", "Log in to see your albums.", "albums")}
          {!profile ? loginSection("Up Next", "Log in to see what you have planned.", "upcoming") : data.is_demo || data.capabilities?.living_activity ? (
            <LivingActivitySection key={profile.id} personId={profile.id} compact dashboard />
          ) : (
            <UpNextCard personId={profile.id} />
          )}
          {featured && !(data.is_demo || data.capabilities?.living_activity) && (
            <MotionPressable
              testID="profile-current-beacon"
              accessibilityRole="button"
              accessibilityLabel={`Open Beacon ${featured.title}`}
              onPress={() => openProfileBeacon(featured.id)}
              style={{
                backgroundColor: colors.surfaceRaised,
                borderRadius: 20,
                padding: 13,
                gap: 10,
                borderWidth: 1,
                borderColor: live ? colors.accent + "55" : colors.border,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: live ? colors.accent : colors.textSecondary,
                  }}
                />
                <Text style={[styles.body, { fontWeight: "600", flex: 1 }]}>
                  {live ? "Current Beacon" : "Next Beacon"}
                </Text>
                {live && (
                  <Text
                    style={{
                      color: colors.accent,
                      fontSize: 11,
                      fontWeight: "700",
                    }}
                  >
                    LIVE
                  </Text>
                )}
                <RowChevron color={colors.textSecondary} />
              </View>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                <BeaconIcon mapIcon={featured.map_icon} emoji={featured.decoration_emoji} category={featured.category} size={52} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text
                    numberOfLines={2}
                    style={[styles.body, { fontWeight: "600" }]}
                  >
                    {featured.title}
                  </Text>
                  <Text style={styles.muted}>
                    {activityWhen(featured, new Date(now))}
                  </Text>
                  {!!meetingLabel && meetingLabel !== featured.title && (
                    <Text style={styles.muted}>{meetingLabel}</Text>
                  )}
                  {!!attendeeProfiles.length && (
                    <View
                      style={{ flexDirection: "row", alignItems: "center", gap: 7 }}
                    >
                      <View style={{ flexDirection: "row", paddingLeft: 4 }}>
                        {attendeeProfiles.map((p) => (
                          <View key={p.id} style={{ marginLeft: -4 }}>
                            <ProfileAvatar profile={p} size={23} />
                          </View>
                        ))}
                      </View>
                      <Text style={styles.muted}>
                        {attendeeProfiles.length === 1 &&
                        attendeeProfiles[0].id === featured.owner_id
                          ? "Hosting"
                          : "Taking part"}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </MotionPressable>
          )}
          {profile ? overviewAccessory : loginSection("Membership", "Log in to see your membership.", "communities")}
          {!own &&
            (contexts.length > 0 ||
              friendIds.length > 0) && (
              <View style={{ gap: 10 }}>
                <Text style={styles.h2}>In common</Text>
                {contexts.slice(0, 2).map((context) => (
                  <MotionPressable
                    accessibilityRole="button"
                    onPress={() => openContext(context)}
                    key={`${context.entityType}:${context.id}`}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      backgroundColor: colors.surfaceRaised,
                      borderRadius: 16,
                      padding: 12,
                      minHeight: 66,
                    }}
                  >
                    <Users size={24} color={colors.accent} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[styles.body, { fontWeight: "600" }]}>
                        {context.name}
                      </Text>
                      <Txt muted>
                        Shared {communityTypeLabel(context.entityType)}
                      </Txt>
                    </View>
                    <RowChevron color={colors.textSecondary} />
                  </MotionPressable>
                ))}
                {contexts.length > 2 && (
                  <Button
                    title="See all shared communities"
                    secondary
                    compact
                    onPress={() => setDirectory("communities")}
                  />
                )}
                {!!friendIds.length && (
                  <Button
                    title={`${friendIds.length} mutual ${friendIds.length === 1 ? "friend" : "friends"}`}
                    secondary
                    compact
                    onPress={() => setDirectory("friends")}
                  />
                )}
              </View>
            )}
          {!profile ? loginSection("Interests", "Log in to add your interests.", "interests") : (own || profile.interests.length > 0) && (
            <View style={{ gap: 10 }}>
              <View style={styles.between}>
                <Text style={styles.h2}>Interests</Text>
                <Button
                  title={own ? "Edit interests" : "More about them"}
                  compact
                  secondary
                  onPress={() =>
                    own ? edit("interests") : onTabChange("About")
                  }
                />
              </View>
              <ProfileTags values={profile.interests.slice(0, 5)} />
              {own && !profile.interests.length && (
                <Txt muted>Add the things you love making time for.</Txt>
              )}
            </View>
          )}
          {!profile ? loginSection("My Space", "Log in to open your collection.", "collections") : own && (
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel="My Collection"
              onPress={() => router.push("/library")}
              style={{ flexDirection: "row", alignItems: "center", minHeight: 52, gap: 12 }}
            >
              <Library size={20} color={colors.accent} />
              <Text style={[styles.body, { flex: 1 }]}>My Collection</Text>
              <ChevronRight size={18} color={colors.textSecondary} />
            </MotionPressable>
          )}
        </View>
        <View style={{ display: tab === "Beacons" ? "flex" : "none" }}>
          {profile ? historyOpened && <BeaconHistory personId={profile.id} /> : loginSection("Beacon History", "Log in to see your Beacons.", "history")}
        </View>
        <View style={{ display: tab === "About" ? "flex" : "none", gap: 20 }}>
          {profile ? <>
          {own && (
            <Button
              title="Edit about you"
              secondary
              compact
              onPress={() => edit()}
            />
          )}
          {!!profile.interests.length && (
            <View style={{ gap: 10 }}>
              <Text style={styles.h2}>Interests</Text>
              <ProfileTags values={profile.interests} />
            </View>
          )}
          {!!profile.identity_tags?.length && (
            <View style={{ gap: 10 }}>
              <Text style={styles.h2}>Identity</Text>
              <ProfileTags values={profile.identity_tags} />
            </View>
          )}
          {[
            profile.home && `Lives in ${profile.home}`,
            profile.birthday_note && `Birthday · ${profile.birthday_note}`,
            profile.personality,
            profile.quote && `“${profile.quote}”`,
          ].some(Boolean) && (
            <View style={{ gap: 8 }}>
              <Text style={styles.h2}>A little more</Text>
              {[
                profile.home && `Lives in ${profile.home}`,
                profile.birthday_note && `Birthday · ${profile.birthday_note}`,
                profile.personality,
                profile.quote && `“${profile.quote}”`,
              ]
                .filter(Boolean)
                .map((value, i) => (
                  <Txt key={i}>{value}</Txt>
                ))}
            </View>
          )}
          {(profile.aspiration_goals?.length > 0 ||
            !!profile.aspirations) && (
            <View ref={aspirationRef} onLayout={() => { if (tab === "About" && sectionRoot.current && onAspirationPosition) aspirationRef.current?.measureLayout(sectionRoot.current, (_x, y) => onAspirationPosition(y), () => {}); }} style={{ gap: 12 }}>
              <View style={styles.between}>
                <Text style={styles.h2}>Making time for</Text>
                {own && (
                  <Button
                    title="Edit aspirations"
                    secondary
                    compact
                    onPress={() => edit("aspirations")}
                  />
                )}
              </View>
              {profile.aspiration_goals?.map((goal) => {
                const progress = own
                  ? getAspirationProgress(
                      goal,
                      data.activities,
                      profile.id,
                      profile.timezone || "UTC",
                    )
                  : null;
                return (
                  <View key={goal.id} style={{ gap: 6 }}>
                    <Text style={[styles.body, { fontWeight: "600" }]}>
                      {goal.title}
                    </Text>
                    <Txt muted>
                      {progress
                        ? `${progress.count} of ${goal.target_per_week} this week${progress.streak ? ` · ${progress.streak}-week streak` : ""}`
                        : `${goal.category} · ${goal.target_per_week} ${goal.target_per_week === 1 ? "Beacon" : "Beacons"} per week`}
                    </Txt>
                    {progress && (
                      <View
                        style={{
                          height: 4,
                          backgroundColor: colors.surfaceRaised,
                          borderRadius: 3,
                          overflow: "hidden",
                        }}
                      >
                        <View
                          style={{
                            height: 4,
                            width: `${Math.min(1, progress.count / Math.max(1, goal.target_per_week)) * 100}%`,
                            backgroundColor: colors.accent,
                          }}
                        />
                      </View>
                    )}
                  </View>
                );
              })}
              {!!profile.aspirations && <Txt>{profile.aspirations}</Txt>}
            </View>
          )}
          </> : loginSection("About you", "Log in to add interests and tell friends about yourself.", "profile")}
        </View>
      </Animated.View>
      <Sheet
        title={
          directory === "friends"
            ? "Mutual friends"
            : own
              ? "Your Squads"
              : directory === "communities"
                ? "Shared communities"
                : "Shared Squads"
        }
        visible={directory !== null}
        onClose={() => setDirectory(null)}
      >
        {directory === "friends" ? (
          friendIds.map((id) => (
            <Button
              key={id}
              title={findSnapshotRow(data.profiles, "id", id)?.name ?? "Friend"}
              secondary
              onPress={() => {
                setDirectory(null);
                router.push({ pathname: "/person/[id]", params: { id } });
              }}
            />
          ))
        ) : (
          <>
            {squadGroups.map((s) => (
              <Button
                key={s.id}
                title={s.name}
                secondary
                onPress={() => {
                  setDirectory(null);
                  router.push({
                    pathname: "/squad/[id]",
                    params: { id: s.id },
                  });
                }}
              />
            ))}
            {!own &&
              directory === "communities" &&
              contexts
                .filter((c) => c.entityType !== "squad")
                .map((c) => (
                  <Button
                    key={`${c.entityType}:${c.id}`}
                    title={c.name}
                    secondary
                    onPress={() => {
                      setDirectory(null);
                      openContext(c);
                    }}
                  />
                ))}
          </>
        )}
        {directory === "friends" && !friendIds.length && (
          <Txt muted>No mutual friends to show.</Txt>
        )}
        {directory === "squads" && !squadGroups.length && !contexts.length && (
          <Txt muted>No Squads to show yet.</Txt>
        )}
      </Sheet>
    </View>
  );
}
