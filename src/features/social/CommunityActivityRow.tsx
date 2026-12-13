import { LiveSignal } from "@/src/features/beacons/components/LiveSignal";
import { BeaconCardArtwork } from "@/src/features/beacons/components/BeaconCardArtwork";
import { rewardTint } from "@/src/features/beacons/rewardLooks";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import type { Activity } from "@/src/shared/types";
import { useBeacon } from "@/src/shared/store";
import { activityWhen } from "@/src/shared/domain";
import { useNow } from "@/src/shared/useNow";
import { useTheme } from "@/src/shared/ui";
import { canReadBeaconActivity } from "@/src/features/beacons/beaconModules";
import { cardSocialPreview } from "@/src/features/beacons/cardSocialPreview";
import { BeaconIcon } from "@/src/features/beacons/components/BeaconIcon";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";

/** Compact community activity preview; participation comes from the existing safe selector. */
export function CommunityActivityRow({
  activity,
  testID,
}: {
  activity: Activity;
  testID?: string;
}) {
  const { data, userId } = useBeacon();
  const { styles, semanticColors: colors } = useTheme();
  const now = useNow();
  if (
    !userId ||
    data.viewer_id !== userId ||
    !canReadBeaconActivity(data, activity, userId)
  )
    return null;
  const social = cardSocialPreview(data, userId, activity.id);
  const state =
    activity.status === "cancelled"
      ? "Canceled"
      : activity.status === "completed" || Date.parse(activity.ends_at) <= now
        ? "Past"
        : Date.parse(activity.starts_at) <= now
          ? "Happening now"
          : "Upcoming";
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Open Beacon ${activity.title}`}
      onPress={() =>
        router.push({ pathname: "/activity/[id]", params: { id: activity.id } })
      }
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 14,
        backgroundColor: colors.surfaceRaised,
        minHeight: 68,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <BeaconCardArtwork category={activity.category} accent={activity.decoration_accent} quiet integrated radius={14}
        tint={rewardTint(data.equipped_looks?.[activity.id]?.card)} />
      <BeaconIcon
        mapIcon={activity.map_icon} emoji={activity.decoration_emoji}
        category={activity.category}
        size={36}
      />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text style={[styles.body, { fontWeight: "600" }]} numberOfLines={1}>
          {activity.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {state === "Happening now" && <LiveSignal />}
          <Text style={[styles.muted, { flex: 1 }]} numberOfLines={1}>
            {[state === "Happening now" ? "Live" : state === "Upcoming" ? null : state,
              activityWhen(activity, new Date(now))].filter(Boolean).join(" · ")}
          </Text>
          {social?.rosterAllowed && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              {social.attendeeAvatars.slice(0, 1).map((person) => (
                <ProfileAvatar key={person.id} profile={person} size={18} />
              ))}
              <Text style={styles.muted}>
                {social.capacity.count}{" "}
                {state === "Past" || state === "Canceled" ? "confirmed" : "going"}
              </Text>
            </View>
          )}
        </View>
      </View>
      <ChevronRight size={17} color={colors.textSecondary} />
    </Pressable>
  );
}
