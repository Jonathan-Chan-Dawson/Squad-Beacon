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
  const title = activity.title.replace(/^Plan stop \d+\s*:\s*(?=\S)/i, "");
  const rowStyle = { minHeight: list ? 44 : 64, flexDirection: "row", alignItems: "center", gap: 4, flex: 1, minWidth: 0, paddingVertical: 4 } as const;
  const content = (
    <>
      <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: accent + "28", alignItems: "center", justifyContent: "center" }}>
        {activity.kind === "beacon"
          ? <BeaconIcon size={16} category={activity.beacon.category} mapIcon={activity.beacon.map_icon} emoji={activity.beacon.decoration_emoji} inline />
          : activity.kind === "personal"
            ? <BeaconIcon size={16} category={activity.category} inline />
            : Icon && <Icon size={14} color={tintMapColor(colors.textPrimary, accent, 0.58)} aria-hidden />}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={list ? { flexDirection: "row", alignItems: "baseline", gap: 4, minWidth: 0 } : undefined}>
          <Text numberOfLines={list ? 1 : 2} style={{ ...tokens.type.caption, color: colors.textPrimary, fontWeight: "600", flexShrink: 1 }}>{title}</Text>
          {metadata ? (
            <Text numberOfLines={list ? 1 : 2} style={{ ...tokens.type.caption, color: colors.textSecondary, maxWidth: list ? "58%" : undefined }}>
              {list ? "· " : ""}{metadata}
            </Text>
          ) : null}
        </View>
      </View>
    </>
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
