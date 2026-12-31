import { Postcard } from "@/src/shared/Postcard";
import { CollectionArt } from "../beacons/components/CollectionArt";
import { RowChevron } from "@/src/shared/RowChevron";
import { LiveSignal } from "@/src/features/beacons/components/LiveSignal";
import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import {
  ChevronDown,
  ArrowUpRight,
  Clock3,
  MapPin,
  Expand,
  Route,
} from "lucide-react-native";
import { Card, useDesignTheme } from "@/src/shared/design-system";
import type { Category } from "@/src/shared/types";
import {
  BeaconCardArtwork,
  beaconCover,
  beaconMotif,
  type BeaconArtworkStyle,
} from "@/src/features/beacons/components/BeaconCardArtwork";
import { BeaconPinGlyph } from "@/src/features/maps/components/BeaconPinGlyph";
import { MapTooltipShell } from "@/src/features/maps/MapTooltipShell";
import {
  discoveryCardMetadata,
  mapBeaconTitle,
  type DiscoveryCardCapacity,
} from "./discoveryCardPresentation";

export type BeaconCardDensity = "standard" | "compact" | "mini" | "nearby" | "postcard";

export type CardPlanContext = {
  title: string;
  onPress: () => void;
  onShowOnMap?: () => void;
  stepIndex?: number | null;
  stop?: { position: number; total: number };
};

export type DiscoveryBeaconCardProps = {
  density?: BeaconCardDensity;
  mapPreview?: boolean;
  activityId: string;
  testID?: string;
  title: string;
  category: Category;
  artworkVariant?: BeaconArtworkStyle;
  mapIcon?: string | null;
  decorationAccent?: string | null;
  decorationEmoji?: string | null;
  relationshipColor?: string;
  cosmeticItem?: string;
  cosmeticTint?: string;
  whenLabel?: string | null;
  postcardHeading?: string;
  statusLabel?: string;
  isLive?: boolean;
  locationLabel?: string | null;
  hostLabel?: string | null;
  description?: string | null;
  goingCount?: number;
  capacity?: DiscoveryCardCapacity | null;
  friendsGoing?: number;
  planContext?: CardPlanContext;
  socialAvatars?: React.ReactNode;
  communityContext?: React.ReactNode;
  context?: React.ReactNode;
  smartFeature?: React.ReactNode;
  primaryAction?: React.ReactNode;
  headerAccessory?: React.ReactNode;
  onDetails?: () => void;
  detailsLabel?: string;
  expanded?: boolean;
  menu?: React.ReactNode;
  shortcutActions?: React.ReactNode;
  actionShortcuts?: React.ReactNode;
  feedback?: React.ReactNode;
};

export function DiscoveryBeaconCard({
  density = "standard",
  mapPreview = false,
  activityId,
  testID = `discovery-beacon-card-${activityId}`,
  title,
  category,
  artworkVariant = beaconMotif(activityId),
  mapIcon,
  decorationAccent,
  relationshipColor,
  cosmeticItem,
  cosmeticTint,
  whenLabel,
  postcardHeading = "Up Next",
  statusLabel,
  isLive = false,
  locationLabel,
  hostLabel,
  description,
  goingCount,
  capacity,
  friendsGoing,
  planContext,
  socialAvatars,
  communityContext,
  context,
  smartFeature,
  primaryAction,
  headerAccessory,
  onDetails,
  detailsLabel,
  expanded,
  menu,
  shortcutActions,
  actionShortcuts,
  feedback,
}: DiscoveryBeaconCardProps) {
  const { colors, tokens } = useDesignTheme();
  const { fontScale } = useWindowDimensions();
  const nearby = density === "nearby";
  const mini = density === "mini";
  const compact = density === "compact";
  const titleText = mapBeaconTitle(
    title,
    !!planContext,
    planContext?.stepIndex,
  ).title;
  const accent = relationshipColor ?? colors.accent;
  const iconSize = mini || nearby || mapPreview || density === "postcard" ? 32 : compact ? 38 : 42;
  const glyphSize = mini || nearby || mapPreview || density === "postcard" ? 19 : compact ? 22 : 25;
  const metadata = { ...(mini || nearby || compact ? tokens.type.compact : tokens.type.secondary), color: colors.textSecondary };
  const when = isLive ? whenLabel?.replace(/^live\s*[·-]\s*/i, "") : whenLabel;
  const status = statusLabel?.trim();
  const stop = planContext?.stop;
  const position = stop ? `${stop.position}/${stop.total}` : null;
  const strictLimit =
    capacity?.strict &&
    Number.isSafeInteger(capacity.limit) &&
    capacity.limit! > 0
      ? capacity.limit
      : null;
  const seats = Number.isFinite(goingCount)
    ? Math.max(0, Math.floor(goingCount!))
    : 0;
  const fill = strictLimit ? Math.min(1, seats / strictLimit) : 0;
  const fillColor =
    capacity?.full || fill >= 1
      ? colors.textSecondary
      : fill >= 0.8
        ? colors.warning
        : colors.success;
  const heading = (
    <Text
      accessibilityRole="header"
      numberOfLines={fontScale > 1.25 ? undefined : nearby ? 1 : 2}
      ellipsizeMode="tail"
      style={{
        ...tokens.type.titleSmall,
        fontSize: mini || nearby ? 15 : mapPreview ? 16 : compact ? 17 : 18,
        lineHeight: mini || nearby || mapPreview ? 20 : compact ? 22 : 24,
        color: colors.textPrimary,
        fontWeight: "700",
      }}
    >
      {titleText}
    </Text>
  );
  const identityIcon = (
    <View
      testID="beacon-category-artwork"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: iconSize,
        height: iconSize,
        borderRadius: iconSize / 2,
        borderWidth: 1.5,
        borderColor: accent,
        backgroundColor: tokens.categories[category].tint,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <BeaconPinGlyph category={category} icon={mapIcon} size={glyphSize} color={colors.textPrimary} />
    </View>
  );
  const timeAndStatus =
    when || status || isLive ? (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          columnGap: 8,
          rowGap: 2,
        }}
      >
        {isLive ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
            <LiveSignal pulse={!mapPreview} />
            <Text
              accessibilityLabel="Happening now"
              style={[
                metadata,
                { color: colors.textPrimary, fontWeight: "700" },
              ]}
            >
              Live
            </Text>
          </View>
        ) : null}
        {when ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              flexShrink: 1,
            }}
          >
            {!mini && !isLive && (
              <Clock3 size={13} color={colors.textSecondary} />
            )}
            <Text
              testID="discovery-timing"
              numberOfLines={nearby && fontScale <= 1.25 ? 1 : undefined}
              style={[metadata, { flexShrink: 1 }]}
            >
              {when}
            </Text>
          </View>
        ) : null}
        {status && status !== when ? (
          <Text
            testID={
              status === "Hosting"
                ? mapPreview
                  ? "map-hosting-status"
                  : "discovery-hosting-status"
                : undefined
            }
            style={metadata}
          >
            {status}
          </Text>
        ) : null}
      </View>
    ) : null;

  if (density === "postcard" && onDetails) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={detailsLabel ?? titleText}
          accessibilityHint={[when, locationLabel, status].filter(Boolean).join(" · ")}
        onPress={onDetails}
        style={({ pressed }) => ({
          borderRadius: 18, minHeight: 148, overflow: "hidden", padding: 14,
          backgroundColor: "#191D38", justifyContent: "space-between", gap: 23, opacity: pressed ? 0.85 : 1,
        })}
      >
        <Postcard scene={beaconCover(category)} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text numberOfLines={1} style={{ flex: 1, color: "#FFFFFF", ...tokens.type.caption, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, textShadowColor: "#0A102F", textShadowRadius: 5 }}>
              {postcardHeading}{status ? " · " + status : ""}
            </Text>
            <ArrowUpRight size={17} color="#FFFFFF" />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text numberOfLines={fontScale > 1.25 ? undefined : 2} style={{ color: "#FFFFFF", fontSize: 21, lineHeight: 25, letterSpacing: -0.5, fontWeight: "700" }}>{titleText}</Text>
              {!!when && <Text numberOfLines={2} style={{ color: "#F2F2FF", ...tokens.type.caption, fontWeight: "600" }}>
                {when}{locationLabel ? " · " + locationLabel : ""}
              </Text>}
          </View>
            {socialAvatars ?? identityIcon}
        </View>
      </Pressable>
    );
  }
  if (nearby || mini || (compact && !mapPreview && !primaryAction && !actionShortcuts && !headerAccessory && !context && !socialAvatars && !planContext && !menu && !smartFeature && !communityContext && !feedback && !shortcutActions)) {
    const row = {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      gap: 8,
      minHeight: nearby ? 52 : mini ? 60 : 68,
      borderRadius: nearby ? 12 : 16,
      paddingHorizontal: nearby ? 8 : 12,
      paddingVertical: nearby ? 5 : 8,
      backgroundColor: mini ? colors.surface : colors.surfaceRaised,
    };
    const content = (
      <>
        <BeaconCardArtwork category={category} accent={decorationAccent} tint={cosmeticTint} variant={artworkVariant} integrated quiet radius={nearby ? 12 : 16} />
        <CollectionArt item={cosmeticItem} />
        {identityIcon}
        <View style={{ flex: 1, minWidth: 0, gap: nearby ? 0 : 2 }}>
          {heading}
          {timeAndStatus}
          {!mini && locationLabel ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              {nearby && <MapPin size={13} color={colors.textSecondary} />}
              <Text numberOfLines={1} style={[metadata, { flexShrink: 1 }]}>
                {locationLabel}
              </Text>
            </View>
          ) : null}
        </View>
        {onDetails &&
          (expanded ? (
            <ChevronDown size={16} color={colors.textSecondary} />
          ) : (
            <RowChevron color={colors.textSecondary} />
          ))}
      </>
    );
    return onDetails ? (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={detailsLabel ?? `Open ${titleText}`}
        accessibilityState={expanded == null ? undefined : { expanded }}
        onPress={onDetails}
        style={({ pressed }) => [row, { opacity: pressed ? 0.7 : 1 }]}
      >
        {content}
      </Pressable>
    ) : (
      <View testID={testID} style={row}>
        {content}
      </View>
    );
  }

  const body = (
    <>
      <BeaconCardArtwork
        category={category}
        accent={decorationAccent}
        variant={artworkVariant}
        tint={cosmeticTint}
        integrated
        quiet={compact && !mapPreview}
        radius={16}
      />
      <CollectionArt item={cosmeticItem} size={80} />
      <View
        testID={mapPreview ? "map-beacon-identity" : undefined}
        style={{ gap: mapPreview ? 2 : 4 }}
      >
        <View
          style={{
            flexDirection: "row",
            flexWrap: fontScale > 1.4 ? "wrap" : "nowrap",
            alignItems: "center",
            gap: 4,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              flexShrink: 1,
            }}
          >
            {identityIcon}
            {!planContext && (
              <Text numberOfLines={1} style={[metadata, { flexShrink: 1 }]}>
                {category}
              </Text>
            )}
          </View>
          <View
            style={{
              marginStart: "auto",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "flex-end",
              flexShrink: 1,
              minWidth: 0,
            }}
          >
            {!!planContext?.title.trim() && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open Plan ${planContext.title}${stop ? `, stop ${stop.position} of ${stop.total}` : ""}`}
                onPress={planContext.onPress}
                style={({ pressed }) => ({
                  minHeight: 44,
                  minWidth: 44,
                  maxWidth: 208,
                  flexShrink: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  gap: 4,
                  paddingHorizontal: 4,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Route color={colors.textSecondary} size={16} />
                <View
                  style={{
                    flexShrink: 1,
                    minWidth: 0,
                    flexDirection: fontScale > 1.4 ? "column" : "row",
                    alignItems: fontScale > 1.4 ? "flex-end" : "center",
                    gap: 3,
                  }}
                >
                  <Text numberOfLines={1} style={[metadata, { flexShrink: 1 }]}>
                    {planContext.title.trim()}
                  </Text>
                  {position && (
                    <Text
                      testID="beacon-plan-position"
                      style={[metadata, { fontWeight: "700" }]}
                    >
                      {position}
                    </Text>
                  )}
                </View>
              </Pressable>
            )}
            {mapPreview && planContext?.onShowOnMap && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Zoom to Fit"
                onPress={planContext.onShowOnMap}
                style={({ pressed }) => ({
                  width: 44,
                  height: 44,
                  justifyContent: "center",
                  alignItems: "center",
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Expand size={18} color={colors.textSecondary} />
              </Pressable>
            )}
            {menu}
            {headerAccessory}
          </View>
        </View>
        {onDetails ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={detailsLabel ?? `Open ${titleText} details`}
            onPress={onDetails}
            style={{ justifyContent: "center", minHeight: 44 }}
          >
            {mapPreview ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>{heading}</View>
                  <RowChevron color={colors.textSecondary} />
                </View>
                {timeAndStatus}
              </>
            ) : heading}
          </Pressable>
        ) : (
          heading
        )}
        {!(mapPreview && onDetails) && timeAndStatus}
        {locationLabel || hostLabel ? (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              columnGap: 8,
              rowGap: 3,
            }}
          >
            {locationLabel ? (
              <View style={{ flexDirection: "row", gap: 4, flexShrink: 1 }}>
                <MapPin size={13} color={colors.textSecondary} />
                <Text
                  testID={
                    mapPreview
                      ? "map-beacon-location"
                      : "discovery-secondary-metadata"
                  }
                  style={[metadata, { flexShrink: 1 }]}
                >
                  {locationLabel}
                </Text>
              </View>
            ) : null}
            {hostLabel ? <Text style={metadata}>{hostLabel}</Text> : null}
          </View>
        ) : null}
        {!compact && description?.trim() ? (
          <Text numberOfLines={2} style={metadata}>
            {description}
          </Text>
        ) : null}
      </View>
      {goingCount != null ? (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {socialAvatars && (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                pointerEvents="none"
              >
                {socialAvatars}
              </View>
            )}
            <Text
              testID="discovery-going-count"
              style={[metadata, { flex: 1 }]}
            >
              {discoveryCardMetadata({ goingCount, capacity, friendsGoing })}
            </Text>
          </View>
          {strictLimit ? (
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Beacon capacity"
              accessibilityValue={{
                min: 0,
                max: strictLimit,
                now: Math.min(seats, strictLimit),
                text: `${seats} of ${strictLimit} accepted seats`,
              }}
              style={{
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.surfaceRaised,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: `${fill * 100}%`,
                  height: 4,
                  backgroundColor: fillColor,
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      {communityContext}
      {context}
      {smartFeature}
      {shortcutActions}
      {primaryAction || actionShortcuts ? (
        <View
          testID="discovery-card-actions"
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: mapPreview ? 4 : 8,
          }}
        >
          {primaryAction ? (
            <View style={{ flex: 1, minWidth: 96 }}>{primaryAction}</View>
          ) : null}
          {actionShortcuts}
        </View>
      ) : null}
      {feedback}
    </>
  );
  return mapPreview ? (
    <MapTooltipShell testID={testID} gap={5} paddingTop={5}>
      {body}
    </MapTooltipShell>
  ) : (
    <Card
      testID={testID}
      style={{
        padding: compact ? 12 : 15,
        gap: compact ? 7 : 10,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      {body}
    </Card>
  );
}
