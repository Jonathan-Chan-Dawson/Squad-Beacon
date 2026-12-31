import { Postcard } from "@/src/shared/Postcard";
import { RowChevron } from "@/src/shared/RowChevron";
import React from "react";
import { Text, View, useWindowDimensions } from "react-native";
import type { planListPresentation } from "./planWorkspaceSelectors";
import {
  Check,
  CalendarDays,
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

export function PlanPreview({
  title, summary, showContext, onPress,
}: {
  title: string;
  summary: ReturnType<typeof planListPresentation>;
  showContext: boolean;
  onPress: () => void;
}) {
  const { semanticColors: c, tokens } = useTheme();
  const { fontScale } = useWindowDimensions();
  const date = summary.dateKey ? new Date(summary.dateKey + "T12:00:00Z") : null;
  const stops = summary.preview;
  const scene = (["twilight", "park", "sunset"] as const)[Array.from(title).reduce((n, char) => n + char.charCodeAt(0), 0) % 3];
  const detail = [summary.date, showContext && summary.context].filter(Boolean).join(" · ");
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={[detail, summary.progress, ...stops].join(", ")}
      onPress={onPress}
      style={{ backgroundColor: c.surface, borderRadius: 16, overflow: "hidden" }}
    >
      <View style={{ flexDirection: "row", gap: 11, alignItems: "center", padding: 12, minHeight: 90, backgroundColor: "#131C38" }}>
        <Postcard scene={scene} />
        <View pointerEvents="none" style={{ position:"absolute", inset:0, backgroundColor:"rgba(5,12,35,0.48)" }} />
        {fontScale <= 1.25 && (
          <View style={{ minWidth: 44, minHeight: 50, paddingHorizontal: 4, borderRadius: 11,
            alignItems: "center", justifyContent: "center", backgroundColor: "rgba(10,17,38,0.80)" }}>
            {date ? (
              <>
                <Text style={{ color: "#BDD4FF", fontWeight: "700", fontSize: 11, letterSpacing: 0.6 }}>
                  {date.toLocaleString(undefined, {month: "short", timeZone: "UTC"}).toLocaleUpperCase()}
                </Text>
                <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "700" }}>{date.getUTCDate()}</Text>
                {date.getUTCFullYear() !== new Date().getFullYear() && (
                  <Text style={{ fontSize: 11, color: "#DEE6FF" }}>{date.getUTCFullYear()}</Text>
                )}
              </>
            ) : <CalendarDays size={21} color="#FFFFFF" />}
          </View>
        )}
        <View style={{ flex: 1, gap: 3 }}>
          <Text numberOfLines={fontScale > 1.25 ? undefined : 2}
            style={{ ...tokens.type.titleSmall, fontSize: 16, lineHeight: 21, color: "#FFFFFF" }}>{title}</Text>
          <Text style={{ ...tokens.type.caption, color: "#EFF3FF" }}>
            {date && fontScale <= 1.25
              ? [date.toLocaleString(undefined, { weekday: "long", timeZone: "UTC" }),
                 showContext && summary.context].filter(Boolean).join(" · ")
              : detail}
          </Text>
        </View>
        <View><ChevronRight size={17} color="#FFFFFF" /></View>
      </View>
      {stops.length > 0 && (
        <View style={{ paddingHorizontal: 12, paddingVertical: 8 }}>
          {stops.map((stop, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", minHeight: 25, gap: 11 }}>
              <View style={{ width: 44, alignSelf: "stretch", alignItems: "center", justifyContent: "center" }}>
                <View style={{ position: "absolute", width: 1, top: i === 0 ? "50%" : 0,
                  bottom: i === stops.length - 1 ? "50%" : 0, backgroundColor: c.border }} />
                <View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 2,
                  borderColor: c.accent, backgroundColor: i === 0 ? c.accent : c.surface }} />
              </View>
              <Text numberOfLines={fontScale > 1.25 ? undefined : 1}
                style={{ ...tokens.type.secondary, flex: 1, color: c.textSecondary }}>{stop}</Text>
            </View>
          ))}
        </View>
      )}
      {summary.showProgress && (
        <Text style={{ ...tokens.type.caption, paddingHorizontal: 14, paddingVertical: 8, color: c.textSecondary }}>{summary.progress}</Text>
      )}
    </MotionPressable>
  );
}

export function PlanChoice({
  title,
  accessibilityLabel,
  detail,
  icon: Icon,
  onPress,
  expanded,
  selected,
  tone,
  inset,
}: {
  title: string;
  accessibilityLabel?: string;
  detail: string;
  icon: LucideIcon;
  onPress: () => void;
  expanded?: boolean;
  selected?: boolean;
  tone?: string;
  inset?: boolean;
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
      accessibilityLabel={accessibilityLabel ?? title}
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
        borderBottomWidth: inset ? 0 : 1,
        borderBottomColor: c.border,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 12,
          backgroundColor: tone ? tone + "20" : selected ? c.surfaceSelected : c.surfaceRaised,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={18} color={tone ?? c.accent} />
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
