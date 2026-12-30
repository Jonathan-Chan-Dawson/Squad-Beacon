import { RowChevron } from "@/src/shared/RowChevron";
import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { CalendarDays, Dices, Radar, ListChecks } from "lucide-react-native";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useBeacon } from "@/src/shared/store";
import { useTheme } from "@/src/shared/ui";
import { switchComposerKind } from "./composerSession";
import { connectedPlanningEnabled } from "./connected";
import { planningKindColors, planningKindLabels } from "./planningLabels";

export const planningCreationModes = [
  {
    kind: "ping",
    label: planningKindLabels.ping,
    tab: "Ping",
    Icon: Radar,
    description: "See who’s interested",
  },
  {
    kind: "time",
    label: planningKindLabels.time,
    tab: "Time",
    Icon: CalendarDays,
    description: "See when people are free",
  },
  {
    kind: "vote",
    label: planningKindLabels.vote,
    tab: "Vote",
    Icon: ListChecks,
    description: "Let the group choose",
  },
  {
    kind: "draw",
    label: planningKindLabels.draw,
    tab: "Draw",
    Icon: Dices,
    description: "Pick a choice at random",
  },
] as const;

export function PlanningTypeIcon({ kind, size = 34 }: { kind: (typeof planningCreationModes)[number]["kind"]; size?: number }) {
  const { semanticColors: colors, resolvedAppearance } = useTheme();
  const tone = kind === "time" ? colors.success : kind === "vote" ? colors.accent : kind === "draw" ? colors.warning : planningKindColors[kind];
  const dark = resolvedAppearance === "dark";
  const Icon = planningCreationModes.find((mode) => mode.kind === kind)!.Icon;
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 3,
      flexShrink: 0, alignItems: "center", justifyContent: "center", backgroundColor: `${tone}${dark ? "2B" : "45"}` }}>
      <Icon size={Math.round(size * 0.57)} color={dark ? tone : colors.textPrimary} strokeWidth={1.8} />
    </View>
  );
}

export function PlanningModeMenu({
  onSelect,
  layout = "list",
}: {
  onSelect: (kind: (typeof planningCreationModes)[number]["kind"]) => void;
  layout?: "grid" | "list";
}) {
  const { data } = useBeacon();
  const { colors, styles } = useTheme();
  const list = layout === "list";
  const modes = planningCreationModes.filter(({ kind }) => kind !== "time" || connectedPlanningEnabled(data));
  return (
    <View style={list ? undefined : { flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {modes.map(({ kind, label, description }, index) => (
          <Pressable
            key={kind}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={description}
            onPress={() => onSelect(kind)}
            style={({ pressed }) => [
              list ? {
                minHeight: 56, flexDirection: "row", alignItems: "center", gap: 11,
                paddingVertical: 7, paddingHorizontal: 2,
                borderBottomWidth: index < modes.length - 1 ? 0.5 : 0,
                borderColor: colors.line,
              } : [styles.card, { flexBasis: "45%", flexGrow: 1, minHeight: 92, gap: 4, padding: 12 }],
              pressed && { opacity: 0.7 },
            ]}
          >
            <PlanningTypeIcon kind={kind} size={list ? 36 : 32} />
            <View style={list ? { flex: 1, minWidth: 0, gap: 2 } : { gap: 3 }}>
              <Text style={[styles.body, list && { fontWeight: "600", fontSize: 15, lineHeight: 18 }]}>{label}</Text>
              <Text style={[styles.muted, list && { fontSize: 13, lineHeight: 17 }]}>{description}</Text>
            </View>
            {list && <RowChevron color={colors.muted} />}
          </Pressable>
        ))}
    </View>
  );
}

export function PlanningKindSelector({
  kind,
  sessionId,
  disabled = false,
}: {
  kind: (typeof planningCreationModes)[number]["kind"];
  sessionId: string;
  disabled?: boolean;
}) {
  const { data, userId } = useBeacon();
  const { styles, colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 365;
  const params = useLocalSearchParams<Record<string, string>>();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Planning type"
      style={{
        flexDirection: "row",
        gap: 3,
      }}
    >
      {planningCreationModes
        .filter(
          (choice) => choice.kind !== "time" || connectedPlanningEnabled(data),
        )
        .map(({ kind: value, tab, label, Icon }) => (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityHint={tab === label ? undefined : label}
            accessibilityState={{ selected: kind === value, disabled }}
            disabled={disabled}
            onPress={() => {
              if (
                value === kind ||
                !userId ||
                data.viewer_id !== userId ||
                disabled
              )
                return;
              const flowId = params.flowId ?? sessionId;
              const timezone =
                data.plans.find((plan) => plan.id === params.returnPlanId)
                  ?.timezone ?? params.timezone;
              const next = switchComposerKind(
                userId,
                flowId,
                kind,
                sessionId,
                value,
                randomUUID,
                timezone,
              );
              router.replace({
                pathname: "/planning/create",
                params: {
                  ...params,
                  kind: value,
                  creationKind: value,
                  flowId,
                  sessionId: next,
                },
              });
            }}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 0,
              minHeight: 44,
              flexDirection: stacked ? "column" : "row",
              paddingVertical: 5,
              paddingHorizontal: 2,
              gap: stacked ? 3 : 5,
              alignItems: "center",
              justifyContent: "center",
              borderBottomWidth: 2,
              borderBottomColor: kind === value ? colors.accent : "transparent",
              backgroundColor: pressed ? colors.surface : "transparent",
              opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
            })}
          >
            <Icon
              size={18}
              strokeWidth={kind === value ? 2.2 : 1.7}
              color={kind === value ? colors.green : colors.muted}
              aria-hidden
            />
            <Text
              style={[
                styles.label,
                {
                  textAlign: "center",
                  color: kind === value ? colors.green : colors.muted,
                  fontWeight: kind === value ? "700" : "500",
                  fontSize: 13,
                },
              ]}
            >
              {tab}
            </Text>
          </Pressable>
        ))}
    </View>
  );
}
