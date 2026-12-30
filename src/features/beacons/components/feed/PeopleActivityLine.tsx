import { RowChevron } from "@/src/shared/RowChevron";
import { Pressable, Text, View } from "react-native";
import { planningCreationModes } from "@/src/features/planning/PlanningKindSelector";
import { planningKindLabels } from "@/src/features/planning/planningLabels";
import { planningMarkerArtwork, tintMapColor } from "@/src/features/maps/markerIdentity";
import { useDesignTheme } from "@/src/shared/design-system";
import { peopleActivityLabel, type PeopleActivityPreview } from "../../socialFriends";
import { BeaconIcon } from "../BeaconIcon";

export function PeopleActivityLine({ activity, now, color, onPress, list }: {
  activity: PeopleActivityPreview;
  now: number;
  color?: string;
  onPress?: () => void;
  list?: boolean;
}) {
  const { colors, tokens } = useDesignTheme();
  const planning = activity.kind !== "beacon" && activity.kind !== "personal";
  const Icon = planning ? planningCreationModes.find(({ kind }) => kind === activity.kind)?.Icon : undefined;
  const accent = planning ? planningMarkerArtwork[activity.kind].color : color ?? colors.textSecondary;
  const label = planning ? planningKindLabels[activity.kind] : undefined;
  const state = peopleActivityLabel(activity, now);
  const metadata = [label, state].filter(Boolean).join(" · ");
  // The detailed role stays in the spoken hint and list view. Prioritize the time on a narrow card.
  const compactMetadata = label ?? state?.split(" · ").at(-1) ?? "";
  const title = activity.title.replace(/^Plan stop \d+\s*:\s*(?=\S)/i, "");
  const rowStyle = { minHeight: list ? 44 : 54, flexDirection: "row", alignItems: "center", gap: 4, flex: 1, minWidth: 0, paddingVertical: 4 } as const;
  const badge = (
      <View style={{ width: list ? 22 : 18, height: list ? 22 : 18, borderRadius: 6, backgroundColor: accent + "28", alignItems: "center", justifyContent: "center" }}>
        {activity.kind === "beacon"
          ? <BeaconIcon size={list ? 16 : 14} category={activity.beacon.category} mapIcon={activity.beacon.map_icon} emoji={activity.beacon.decoration_emoji} inline />
          : activity.kind === "personal"
            ? <BeaconIcon size={list ? 16 : 14} category={activity.category} inline />
            : Icon && <Icon size={14} color={tintMapColor(colors.textPrimary, accent, 0.58)} aria-hidden />}
      </View>
  );
  const heading = (
    <Text numberOfLines={list ? 1 : 2} style={{ ...tokens.type.caption, color: colors.textPrimary, fontWeight: "600", flexShrink: 1 }}>
      {title}
    </Text>
  );
  const content = list ? (
    <>
      {badge}
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        {heading}
        {!!metadata && (
          <Text numberOfLines={1} style={{ ...tokens.type.caption, color: colors.textSecondary }}>
            {metadata}
          </Text>
        )}
      </View>
    </>
  ) : (
    <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
      {heading}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        {badge}
        <Text numberOfLines={1} style={{ ...tokens.type.caption, color: colors.textSecondary, flexShrink: 1 }}>
          {compactMetadata}
        </Text>
      </View>
    </View>
  );
  if (!onPress) return <View style={rowStyle}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={activity.kind === "beacon" ? `Open Beacon: ${activity.title}` : `Open ${label ?? "activity"}: ${activity.title}`}
      accessibilityHint={state}
      onPress={onPress}
      style={({ pressed }) => [rowStyle, pressed && { opacity: 0.65 }]}
    >
      {content}
      {list && <RowChevron compact color={colors.textSecondary} />}
    </Pressable>
  );
}
