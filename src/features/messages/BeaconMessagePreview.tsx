import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useBeacon } from "@/src/shared/store";
import { canReadBeaconActivity } from "@/src/features/beacons/beaconModules";
import { useDesignTheme } from "@/src/shared/design-system";
import { MotionPressable } from "@/src/shared/MotionPressable";
import { Postcard } from "@/src/shared/Postcard";
import { beaconCover } from "@/src/features/beacons/components/BeaconCardArtwork";
import type { Activity } from "@/src/shared/types";
import { RowChevron } from "@/src/shared/RowChevron";
import { beaconLinkId } from "./beaconLinks";

export function BeaconMessagePreview({ body }: { body: string }) {
  const { data, userId } = useBeacon();
  const { colors } = useDesignTheme();
  const id = beaconLinkId(
    body,
    typeof window === "undefined" ? undefined : window.location.origin,
  );
  if (!id) return null;
  const beacon =
    data.viewer_id === userId
      ? data.activities.find((row) => row.id === id)
      : undefined;
  if (!beacon || !userId || !canReadBeaconActivity(data, beacon, userId))
    return (
      <View style={{ padding: 10 }}>
        <Text style={{ color: colors.textSecondary }}>Beacon unavailable</Text>
      </View>
    );
  return <ChatBeaconCard beacon={beacon} />;
}

/** Used for readable Beacon links and the squad's next authorized meetup. */
export function ChatBeaconCard({ beacon, pinned }: { beacon: Activity; pinned?: "Live" | "Up next" }) {
  const { colors } = useDesignTheme();
  const router = useRouter();
  const date = new Date(beacon.starts_at);
  const time = date.toLocaleString([], {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={`View Beacon ${beacon.title}`}
      accessibilityHint={`${pinned ?? "Beacon"} · ${time}`}
      onPress={() =>
        router.push({ pathname: "/activity/[id]", params: { id: beacon.id } })
      }
      style={{
        minHeight: 56,
        padding: 8, borderRadius: 14,
        backgroundColor: colors.surfaceRaised,
        flexDirection: "row", alignItems: "center", gap: 10,
      }}
    >
      <View style={{ width: 42, height: 42, borderRadius: 11, overflow: "hidden" }}>
        <Postcard scene={beaconCover(beacon.category)} shade={false} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text numberOfLines={pinned ? 1 : 2} style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 14, lineHeight: 18 }}>
          {beacon.title}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 16 }}>
          <Text style={{ color: colors.accent, fontWeight: "600" }}>{pinned ?? "View Beacon"}</Text> · {time}
        </Text>
      </View>
      <RowChevron compact color={colors.textSecondary} />
    </MotionPressable>
  );
}
