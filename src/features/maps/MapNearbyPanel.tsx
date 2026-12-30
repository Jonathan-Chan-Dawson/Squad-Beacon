import { followedBeaconIds } from "@/src/features/discovery/beaconTopics";
import type { PublicBeaconSummary } from "@/src/features/discovery/types";
import React, { useState } from "react";
import { Pressable, FlatList, Text, TextInput, View, type ViewStyle } from "react-native";
import { ChevronDown, ChevronUp, Scan, Search } from "lucide-react-native";
import { cardPresentation as card } from "@/src/theme/cardPresentation";
import { useBeacon } from "@/src/shared/store";
import { findSnapshotRow } from "@/src/shared/snapshotRows";
import { useNow } from "@/src/shared/useNow";
import { activeAvailability, nextAvailabilityExpiry } from "@/src/features/beacons/availability";
import { useAvailabilityNow } from "@/src/features/beacons/availabilityClock";
import { Button, useTheme } from "@/src/shared/ui";
import { clusterPeople } from "./mapDiscovery";
import { canReadBeaconActivity } from "@/src/features/beacons/beaconModules";
import { canReadBeaconMeetingDetails } from "./filtering";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import { DiscoveryBeaconCard } from "@/src/features/discovery/DiscoveryBeaconCard";
import {
  beaconDiscoveryTier,
  beaconPreviewWhen,
  personDiscoveryReason,
} from "./discoveryRanking";
import {
  MapTooltipShell,
  MapTooltipHeader,
  MapTooltipClose,
} from "./MapTooltipShell";
import { matchesSearch } from "@/src/shared/search";
import { PlanningPinFace } from "./components/PlanningPinFace";
import type { MapContextPoint } from "./contextFilters";

export function MapNearbyPanel({
  beaconIds,
  publicBeacons: publicRows = [],
  onPublicBeacon,
  personIds,
  planningPoints = [],
  onPlanning,
  initialSection,
  onClose,
  onBeacon,
  onPerson,
  onFit,
  compact = false,
}: {
  compact?: boolean;
  beaconIds: string[];
  publicBeacons?: PublicBeaconSummary[];
  onPublicBeacon?: (id: string) => void;
  personIds: string[];
  planningPoints?: MapContextPoint[];
  onPlanning?: (point: MapContextPoint) => void;
  initialSection?: "Beacons" | "Friends" | "Planning";
  onClose(): void;
  onBeacon(id: string): void;
  onPerson(id: string): void;
  onFit(): void;
}) {
  const { data, userId } = useBeacon();
  const { styles, colors, tokens } = useTheme();
  const mapNow = useNow();
  const authorizedAvailability = userId && data.viewer_id === userId ? data.presence : undefined;
  const now = Math.max(mapNow, useAvailabilityNow(nextAvailabilityExpiry(authorizedAvailability, mapNow)));
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const hasBeacons = beaconIds.length || publicRows.length;
  const [selectedTab, setTab] = useState<"Beacons" | "Friends" | "Planning">(
    initialSection ?? (hasBeacons ? "Beacons" : planningPoints.length ? "Planning" : "Friends"),
  );
  const tab = selectedTab === "Planning" && !planningPoints.length ? (hasBeacons ? "Beacons" : "Friends") : selectedTab;
  const beacons = React.useMemo(() => {
    const clusterIds = new Set(beaconIds);
    const prioritized = followedBeaconIds(data, userId, true);
    return userId
      ? data.activities
          .filter(
            (activity) =>
              clusterIds.has(activity.id) &&
              canReadBeaconActivity(data, activity, userId),
          )
          .sort(
            (a, b) =>
              beaconDiscoveryTier(data, a, userId, now) -
                beaconDiscoveryTier(data, b, userId, now) ||
              Number(prioritized.has(b.id)) - Number(prioritized.has(a.id)) ||
              Date.parse(a.starts_at) - Date.parse(b.starts_at),
          )
      : [];
  }, [beaconIds, data, userId, now]);
  const people = React.useMemo(() => clusterPeople(data, [], personIds, userId), [data, personIds, userId]);
  const nearbyIds = new Set(people.map((person) => person.id));
  const freeCount = authorizedAvailability?.filter((row) => nearbyIds.has(row.owner_id) && activeAvailability(row, now)?.status === "available").length ?? 0;
  const readableIds = new Set(beacons.map((row) => row.id));
  const publicBeacons = [
    ...new Map(
      publicRows
        .filter((row) => !readableIds.has(row.activity_id))
        .map((row) => [row.activity_id, row]),
    ).values(),
  ];
  const beaconCount = beacons.length + publicBeacons.length;
  const matchingBeacons = beacons.filter((activity) => matchesSearch(query, activity.title));
  const matchingPublicBeacons = publicBeacons.filter((row) => matchesSearch(query, row.title, row.area_label));
  const matchingPeople = people.filter((person) => matchesSearch(query, person.name, person.username));
  const matchingPlanning = planningPoints.filter((point) => matchesSearch(query, point.title, point.planningPlace));
  const counts = {
    Beacons: matchingBeacons.length + matchingPublicBeacons.length,
    Friends: matchingPeople.length,
    Planning: matchingPlanning.length,
  };
  const sections = planningPoints.length ? (["Beacons", "Friends", "Planning"] as const) : (["Beacons", "Friends"] as const);
  const limit = compact || expanded || query ? Infinity : 3;
  const rows = [
    ...(compact || tab === "Beacons" ? [
      ...matchingBeacons.slice(0, limit).map(activity => ({ key: "beacon:" + activity.id, activity })),
      ...matchingPublicBeacons.slice(0, Math.max(0, limit - matchingBeacons.length))
        .map(row => ({ key: "public:" + row.activity_id, publicBeacon: row })),
    ] : []),
    ...(compact || tab === "Friends" ? matchingPeople.slice(0, limit).map(person => ({ key: "friend:" + person.id, person })) : []),
    ...(compact || tab === "Planning" ? matchingPlanning.slice(0, limit).map(point => ({ key: "planning:" + point.id, point })) : []),
  ];
  const resultRow: ViewStyle = {
    minHeight: 48,
    paddingHorizontal: card.rowGap,
    paddingVertical: card.inlineGap,
    gap: card.rowGap,
    borderRadius: card.smallInsetRadius,
    backgroundColor: colors.bg,
  };
  return (
    <View style={{ maxHeight: 320, flexShrink: 1 }}>
      <MapTooltipShell testID="map-nearby-panel">
        <MapTooltipHeader
          controls={
            <>
              <Pressable accessibilityRole="button" accessibilityLabel="Zoom to fit" onPress={(event) => { event.stopPropagation(); onFit(); }}
                style={({ pressed }) => ({ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.65 : 1 })}>
                <View style={{ backgroundColor: colors.primaryContainer, borderRadius: 12, padding: 8 }}>
                  <Scan size={19} color={colors.primary} />
                </View>
              </Pressable>
              <MapTooltipClose label="Close Nearby" onClose={onClose} />
            </>
          }
        >
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={[styles.h2, tokens.type.titleSmall]}>
              Nearby · {beaconCount + people.length + planningPoints.length}
            </Text>
            {freeCount > 0 && <Text style={styles.muted}>{freeCount} {freeCount === 1 ? "friend is" : "friends are"} free</Text>}
          </View>
        </MapTooltipHeader>
        {!compact && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: card.rowGap, paddingHorizontal: card.rowGap, borderRadius: 13, backgroundColor: colors.bg }}>
            <Search size={15} color={colors.muted} />
            <TextInput
              accessibilityLabel={planningPoints.length ? "Search nearby Beacons, friends and planning" : "Search nearby Beacons and friends"}
              value={query}
              onChangeText={setQuery}
              placeholder="Search this cluster"
              placeholderTextColor={colors.muted}
              style={{ flex: 1, minWidth: 0, minHeight: 44, color: colors.ink, ...tokens.type.secondary }}
            />
          </View>
        )}
        {!compact && (
          <View
            accessibilityRole="tablist"
            accessibilityLabel="Nearby sections"
            style={{ flexDirection: "row", gap: 2, borderBottomWidth: 1, borderColor: colors.line }}
          >
            {sections.map((value) => (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityLabel={`${value}, ${counts[value]}`}
                aria-selected={tab === value}
                accessibilityState={{ selected: tab === value }}
                onPress={() => { setTab(value); setExpanded(false); }}
                style={({ pressed }) => ({
                  flex: 1,
                  minWidth: 0,
                  minHeight: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  borderBottomWidth: 2,
                  borderBottomColor: tab === value ? colors.primary : "transparent",
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text style={[tokens.type.compact, { textAlign: "center", color: tab === value ? colors.primary : colors.muted, fontWeight: "600" }]}>
                  {value}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: "700", color: tab === value ? colors.primary : colors.muted }}>
                  {counts[value].toLocaleString()}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <FlatList
          key={tab}
          data={rows}
          initialNumToRender={4}
          maxToRenderPerBatch={5}
          windowSize={5}
          nestedScrollEnabled
          style={{ flexShrink: 1, minHeight: 0, maxHeight: compact ? 240 : 180 }}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={NearbyGap}
          renderItem={({ item }) => {
            if ("activity" in item) {
              const { activity } = item;
              const place =
                userId && canReadBeaconMeetingDetails(data, activity, userId)
                  ? findSnapshotRow(data.places, "activity_id", activity.id)
                  : undefined;
              return (
                <DiscoveryBeaconCard
                  activityId={activity.id}
                  density="nearby"
                  title={activity.title}
                  category={activity.category}
                  mapIcon={activity.map_icon}
                  decorationEmoji={activity.decoration_emoji}
                  whenLabel={beaconPreviewWhen(activity, now)}
                  locationLabel={place?.online_url ? "Virtual" : place?.label}
                  detailsLabel={`Select ${activity.title} Beacon`}
                  onDetails={() => onBeacon(activity.id)}
                />
              );
            }
            if ("publicBeacon" in item) {
              const row = item.publicBeacon;
              return (
                <DiscoveryBeaconCard
                  activityId={row.activity_id}
                  density="nearby"
                  title={row.title}
                  category={row.category}
                  mapIcon={row.map_icon}
                  whenLabel={beaconPreviewWhen({ ...row, timezone: "" }, now)}
                  locationLabel={row.area_label}
                  detailsLabel={`Preview ${row.title} public Beacon`}
                  onDetails={onPublicBeacon ? () => onPublicBeacon(row.activity_id) : undefined}
                />
              );
            }
            if ("person" in item) {
              const { person } = item;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`View ${person.name}'s profile`}
                  onPress={() => onPerson(person.id)}
                  style={({ pressed }) => [styles.row, resultRow, { opacity: pressed ? 0.74 : 1 }]}
                >
                  <ProfileAvatar profile={person} size={32} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.body, tokens.type.secondary, { fontWeight: "600" }]}
                    >
                      {person.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.muted}>
                      {userId
                        ? personDiscoveryReason(data, person, userId)
                        : ""}
                    </Text>
                  </View>
                </Pressable>
              );
            }
            const { point } = item;
            return (
              <Pressable accessibilityRole="button"
                accessibilityLabel={`Preview ${point.title}`} onPress={() => onPlanning?.(point)}
                style={({ pressed }) => [styles.row, resultRow, { opacity: pressed ? 0.74 : 1 }]}>
                <PlanningPinFace kind={point.planningKind ?? "ping"} size={26} />
                <Text numberOfLines={2} style={[styles.body, tokens.type.secondary, { flex: 1, fontWeight: "600" }]}>{point.title}</Text>
              </Pressable>
            );
          }}
          ListFooterComponent={!compact && !query && counts[tab] > 3 ? (
            <View style={{ alignSelf: "flex-start", paddingTop: 4 }}>
              <Button
                title={expanded ? "Show fewer" : "View all"}
                icon={expanded ? <ChevronUp size={16} color={colors.ink} /> : <ChevronDown size={16} color={colors.ink} />}
                secondary
                compact
                onPress={() => setExpanded(!expanded)}
              />
            </View>
          ) : null}
          ListEmptyComponent={<Text style={styles.muted}>No matching {tab.toLowerCase()}.</Text>}
        />
      </MapTooltipShell>
    </View>
  );
}

function NearbyGap() {
  return <View style={{ height: 4 }} />;
}
