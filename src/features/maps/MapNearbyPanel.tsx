import { followedBeaconIds } from "@/src/features/discovery/beaconTopics";
import type { PublicBeaconSummary } from "@/src/features/discovery/types";
import React, { useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View, type ViewStyle } from "react-native";
import { Info, Maximize2, Search } from "lucide-react-native";
import { cardPresentation as card } from "@/src/theme/cardPresentation";
import { useBeacon } from "@/src/shared/store";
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
  MapTooltipControl,
  MapTooltipClose,
} from "./MapTooltipShell";
import { ActionRow, ContextMenu } from "@/src/shared/ContextMenu";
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
  const [infoOpen, setInfoOpen] = useState(false);
  const infoAnchor = useRef<View>(null);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedTab, setTab] = useState<"Beacons" | "Friends" | "Planning">(
    initialSection ?? (beaconIds.length ? "Beacons" : planningPoints.length ? "Planning" : "Friends"),
  );
  const tab = selectedTab === "Planning" && !planningPoints.length ? (beaconIds.length ? "Beacons" : "Friends") : selectedTab;
  const prioritized = followedBeaconIds(data, userId, true);
  const beacons = userId
    ? data.activities
        .filter(
          (activity) =>
            beaconIds.includes(activity.id) &&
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
  const people = clusterPeople(data, [], personIds, userId);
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
  const counts = { Beacons: beaconCount, Friends: people.length, Planning: planningPoints.length };
  const sections = planningPoints.length ? (["Beacons", "Friends", "Planning"] as const) : (["Beacons", "Friends"] as const);
  const hasMatches = compact
    ? matchingBeacons.length + matchingPublicBeacons.length + matchingPeople.length + matchingPlanning.length > 0
    : tab === "Beacons"
      ? matchingBeacons.length + matchingPublicBeacons.length > 0
      : tab === "Planning" ? matchingPlanning.length > 0 : matchingPeople.length > 0;
  const resultRow: ViewStyle = {
    minHeight: 48,
    paddingHorizontal: card.rowGap,
    paddingVertical: card.inlineGap,
    gap: card.rowGap,
    borderRadius: card.smallInsetRadius,
    backgroundColor: colors.surfaceRaised,
  };
  return (
    <View style={{ maxHeight: 320, flexShrink: 1 }}>
      <MapTooltipShell testID="map-nearby-panel">
        <MapTooltipHeader
          controls={
            <>
              <View ref={infoAnchor} collapsable={false}>
                <MapTooltipControl
                  label="Cluster info & actions"
                  onPress={() => setInfoOpen(true)}
                  icon={<Info size={18} color={colors.ink} />}
                  expanded={infoOpen}
                />
              </View>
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
          <View style={{ flexDirection: "row", alignItems: "center", gap: card.rowGap, paddingHorizontal: card.rowGap, borderWidth: 1, borderRadius: card.insetRadius, borderColor: colors.line, backgroundColor: colors.bg }}>
            <Search size={15} color={colors.muted} />
            <TextInput
              accessibilityLabel={planningPoints.length ? "Search nearby Beacons, friends and planning" : "Search nearby Beacons and friends"}
              value={query}
              onChangeText={setQuery}
              placeholder="Search this cluster"
              placeholderTextColor={colors.muted}
              style={{ flex: 1, minWidth: 0, minHeight: card.touchTarget, color: colors.ink, ...tokens.type.secondary }}
            />
          </View>
        )}
        {!compact && (
          <View
            accessibilityRole="tablist"
            accessibilityLabel="Nearby sections"
            style={{ flexDirection: "row", gap: card.rowGap, borderBottomWidth: 1, borderColor: colors.line }}
          >
            {sections.map((value) => (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityLabel={`${value}, ${counts[value]}`}
                aria-selected={tab === value}
                accessibilityState={{ selected: tab === value }}
                onPress={() => setTab(value)}
                style={({ pressed }) => ({
                  paddingHorizontal: card.rowGap,
                  minHeight: card.touchTarget,
                  alignItems: "center",
                  justifyContent: "center",
                  borderBottomWidth: 2,
                  borderBottomColor: tab === value ? colors.primary : "transparent",
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text style={[tokens.type.secondary, { color: tab === value ? colors.primary : colors.muted, fontWeight: "600" }]}>
                  {value} {counts[value]}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <ScrollView
          style={{
            flexShrink: 1,
            minHeight: 0,
            maxHeight: compact ? 240 : 180,
          }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            gap: 4,
            paddingBottom: 0,
          }}
        >
          {(compact || tab === "Beacons") &&
            matchingBeacons
              .slice(0, compact || expanded || query ? undefined : 3)
              .map((activity) => {
                const place =
                  userId && canReadBeaconMeetingDetails(data, activity, userId)
                    ? data.places.find((row) => row.activity_id === activity.id)
                    : undefined;
                return (
                  <DiscoveryBeaconCard
                    key={activity.id}
                    activityId={activity.id}
                    density="compact"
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
              })}
          {(compact || tab === "Beacons") &&
            matchingPublicBeacons
              .slice(
                0,
                compact || expanded || query
                  ? undefined
                  : Math.max(0, 3 - beacons.length),
              )
              .map((row) => (
                <DiscoveryBeaconCard
                  key={row.activity_id}
                  activityId={row.activity_id}
                  density="compact"
                  title={row.title}
                  category={row.category}
                  mapIcon={row.map_icon}
                  whenLabel={beaconPreviewWhen({ ...row, timezone: "" }, now)}
                  locationLabel={row.area_label}
                  detailsLabel={`Preview ${row.title} public Beacon`}
                  onDetails={onPublicBeacon ? () => onPublicBeacon(row.activity_id) : undefined}
                />
              ))}
          {(compact || tab === "Friends") &&
            matchingPeople
              .slice(0, compact || expanded || query ? undefined : 3)
              .map((person) => (
                <Pressable
                  key={person.id}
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
              ))}
          {(compact || tab === "Planning") && matchingPlanning
            .slice(0, compact || expanded || query ? undefined : 3)
            .map((point) => <Pressable key={point.id} accessibilityRole="button"
              accessibilityLabel={`Preview ${point.title}`} onPress={() => onPlanning?.(point)}
              style={({ pressed }) => [styles.row, resultRow, { opacity: pressed ? 0.74 : 1 }]}>
              <PlanningPinFace kind={point.planningKind ?? "ping"} size={24} />
              <Text numberOfLines={2} style={[styles.body, { flex: 1 }]}>{point.title}</Text>
            </Pressable>)}
          {!compact &&
            !query &&
            counts[tab] > 3 && (
              <View style={{ alignSelf: "flex-start" }}>
                <Button
                  title={expanded ? "Show fewer" : "View all"}
                  secondary
                  compact
                  onPress={() => setExpanded(!expanded)}
                />
              </View>
            )}
          {!hasMatches && (
            <Text style={styles.muted}>No matching {tab.toLowerCase()}.</Text>
          )}
        </ScrollView>
      </MapTooltipShell>
      <ContextMenu
        title="Nearby"
        visible={infoOpen}
        anchorRef={infoAnchor}
        onClose={() => setInfoOpen(false)}
      >
        <Text style={styles.muted}>
          {beacons.length + publicBeacons.length} Beacons · {people.length}{" "}
          friends nearby{planningPoints.length ? ` · ${planningPoints.length} planning` : ""}. Proximity does not indicate attendance.
        </Text>
        <ActionRow
          label="Zoom to fit"
          icon={<Maximize2 size={18} color={colors.ink} />}
          onPress={() => {
            setInfoOpen(false);
            onFit();
          }}
        />
      </ContextMenu>
    </View>
  );
}
