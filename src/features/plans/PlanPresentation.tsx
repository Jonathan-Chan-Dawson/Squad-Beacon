import { RowChevron } from "@/src/shared/RowChevron";
import React from "react";
import { Text, View } from "react-native";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Lightbulb,
  MapPin,
  MessageCircle,
  Sparkles,
  type LucideIcon,
} from "lucide-react-native";
import { MotionPressable } from "@/src/shared/MotionPressable";
import { useTheme } from "@/src/shared/ui";

export function PlanChoice({
  title,
  detail,
  icon: Icon,
  onPress,
  expanded,
  selected,
}: {
  title: string;
  detail: string;
  icon: LucideIcon;
  onPress: () => void;
  expanded?: boolean;
  selected?: boolean;
}) {
  const { semanticColors: c, tokens } = useTheme();
  const EndIcon =
    expanded === undefined
      ? selected === undefined
        ? ChevronRight
        : selected
          ? Check
          : undefined
      : expanded
        ? ChevronDown
        : ChevronRight;
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={detail.replace(/\n/g, ", ")}
      accessibilityState={{ expanded, selected }}
      aria-expanded={expanded}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 10,
        minHeight: 60,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 12,
          backgroundColor: selected ? c.surfaceSelected : c.surfaceRaised,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={18} color={c.accent} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text
          style={{
            color: c.textPrimary,
            ...tokens.type.body,
            fontWeight: "600",
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            color: c.textSecondary,
            ...tokens.type.caption,
            lineHeight: 18,
          }}
        >
          {detail}
        </Text>
      </View>
      <View style={{ width: 18 }}>
        {EndIcon && (
          <EndIcon size={18} color={selected ? c.accent : c.textSecondary} />
        )}
      </View>
    </MotionPressable>
  );
}

export function TimelineHeading({
  title,
  index,
  kind,
  pending,
  expanded,
  onPress,
}: {
  title: string;
  index: number;
  kind: "beacon" | "decision" | "idea";
  pending: boolean;
  expanded: boolean;
  onPress: () => void;
}) {
  const { semanticColors: c } = useTheme();
  const Icon =
    kind === "beacon"
      ? MapPin
      : kind === "decision"
        ? MessageCircle
        : Lightbulb;
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={`${index + 1}. ${title}`}
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 52,
        paddingVertical: 6,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: kind === "beacon" ? c.accent : c.surfaceRaised,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={18} color={kind === "beacon" ? c.onAccent : c.accent} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text
          style={{
            color: c.textSecondary,
            fontSize: 10,
            fontWeight: "600",
            letterSpacing: 1,
          }}
        >
          STOP {index + 1}
        </Text>
        <Text
          style={{
            color: c.textPrimary,
            fontWeight: "600",
            fontSize: 17,
            lineHeight: 23,
          }}
        >
          {title}
        </Text>
      </View>
      {pending ? (
        <Clock3 size={15} color={c.textSecondary} />
      ) : kind === "beacon" ? (
        <Check size={15} color={c.accent} />
      ) : null}
      {expanded ? (
        <ChevronDown size={17} color={c.textSecondary} />
      ) : (
        <RowChevron color={c.textSecondary} />
      )}
    </MotionPressable>
  );
}

export function PlanProgress({
  confirmed,
  ideas,
  decisions,
}: {
  confirmed: number;
  ideas: number;
  decisions: number;
}) {
  const { semanticColors: c } = useTheme();
  if (confirmed + ideas + decisions === 0) return null;
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 14,
        paddingVertical: 8,
      }}
    >
      {[
        [
          Check,
          `${confirmed} linked ${confirmed === 1 ? "Beacon" : "Beacons"}`,
        ],
        [Lightbulb, `${ideas} ${ideas === 1 ? "idea" : "ideas"}`],
        [
          Sparkles,
          `${decisions} ${decisions === 1 ? "decision" : "decisions"}`,
        ],
      ]
        .filter(([, label]) => !String(label).startsWith("0 "))
        .map(([Icon, label]) => {
          const Glyph = Icon as LucideIcon;
          return (
            <View
              key={String(label)}
              style={{ flexDirection: "row", gap: 5, alignItems: "center" }}
            >
              <Glyph size={14} color={c.accent} />
              <Text style={{ fontSize: 12, color: c.textSecondary }}>
                {String(label)}
              </Text>
            </View>
          );
        })}
    </View>
  );
}
