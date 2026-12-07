import { ThemedSwitch } from "@/src/shared/ThemedSwitch";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  List,
} from "lucide-react-native";
import { useTheme } from "@/src/shared/ui";
import { BeaconIcon } from "@/src/features/beacons/components/BeaconIcon";
import type { Category } from "@/src/shared/types";

/** Keep response submission and its quieter reset action together. */
export function PlanningActionRow({ primary, secondary }: {
  primary: React.ReactNode;
  secondary?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 8, paddingTop: 10, marginTop: 6, borderTopWidth: 1, borderTopColor: colors.line }}>
      {secondary && <View style={{ minWidth: 96 }}>{secondary}</View>}
      <View style={{ flexGrow: 1, flexBasis: 140, minWidth: 140 }}>{primary}</View>
    </View>
  );
}

export function PlanningLink({
  title,
  onPress,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, styles } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text
        style={[
          styles.body,
          { color: colors.green, flexShrink: 1, fontSize: 14 },
        ]}
      >
        {title}
      </Text>
      <ArrowUpRight size={16} color={colors.green} />
    </Pressable>
  );
}

export function PlanningDisclosure({
  title,
  summary,
  children,
  initialOpen = false,
  icon,
  keepMounted = false,
}: {
  title: string;
  summary?: string;
  children: React.ReactNode;
  initialOpen?: boolean;
  icon?: React.ReactNode;
  keepMounted?: boolean;
}) {
  const { colors, styles } = useTheme();
  const [open, setOpen] = useState(initialOpen);
  const [visited, setVisited] = useState(initialOpen);
  return (
    <View style={{ gap: open ? 8 : 0, borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 2 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => {
          setVisited(true);
          setOpen(!open);
        }}
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        {icon}
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={[styles.body, { fontSize: 14, fontWeight: "600" }]}>
            {title}
          </Text>
          {summary && <Text style={[styles.label, { fontSize: 12, lineHeight: 17, fontWeight: "400", color: colors.muted }]}>{summary}</Text>}
        </View>
        {open ? (
          <ChevronUp size={17} color={colors.muted} />
        ) : (
          <ChevronDown size={17} color={colors.muted} />
        )}
      </Pressable>
      {keepMounted && visited
        ? <View style={{ display: open ? "flex" : "none" }}>{children}</View>
        : open && children}
    </View>
  );
}

export function PlanningToggle({
  title,
  description,
  value,
  onChange,
  disabled = false,
}: {
  title: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const { styles } = useTheme();
  return (
    <View
      style={{
        minHeight: 52,
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
      }}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[styles.body, { fontSize: 14, fontWeight: "600" }]}>
          {title}
        </Text>
        {description && <Text style={styles.muted}>{description}</Text>}
      </View>
      <ThemedSwitch
        accessibilityLabel={title}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
      />
    </View>
  );
}

export function PlanningChoiceRow({
  title,
  accessibilityLabel = title,
  description,
  selected = false,
  onSelect,
  disabled = false,
  icon,
  children,
  result = false,
  recommended = false,
  value,
}: {
  title: string;
  accessibilityLabel?: string;
  description?: string;
  selected?: boolean;
  onSelect?: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  result?: boolean;
  recommended?: boolean;
  value?: string;
}) {
  const { styles, colors, semanticColors: c } = useTheme();
  const Row = onSelect ? Pressable : View;
  return (
    <Row
      {...(onSelect ? {
        accessibilityRole: "radio" as const,
        accessibilityLabel,
        accessibilityHint: description,
        accessibilityState: { checked: selected, disabled },
        onPress: onSelect,
        disabled,
      } : {})}
      style={{
        minHeight: 56,
        flexDirection: result ? "column" : "row",
        alignItems: result ? "stretch" : "center",
        gap: 10,
        paddingVertical: 10,
        ...(result ? {
          paddingHorizontal: 12, borderRadius: 12, borderWidth: 1,
          borderColor: selected ? c.accent : recommended ? `${c.success}55` : "transparent",
          backgroundColor: selected ? c.surfaceSelected : recommended ? `${c.success}12` : c.surfaceRaised,
        } : { borderBottomWidth: 1, borderBottomColor: colors.line }),
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <View style={{ flex: result ? undefined : 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 9 }}>
      {icon}
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text
          style={[
            styles.body,
            { fontSize: 14, fontWeight: selected ? "700" : "500" },
          ]}
        >
          {title}
        </Text>
        {description && <Text style={styles.muted}>{description}</Text>}
        {!result && children}
      </View>
      {!!value && <Text style={[styles.label, { color: c.textPrimary, fontVariant: ["tabular-nums"], fontWeight: "700" }]}>{value}</Text>}
      {onSelect && <View
        style={{
          height: 22,
          width: 22,
          borderRadius: 11,
          borderWidth: 1,
          borderColor: selected ? colors.green : colors.muted,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: selected ? colors.green : "transparent",
        }}
      >
        {selected && <Check size={14} color={colors.surface} />}
      </View>}
      {!onSelect && selected && <Check size={17} color={colors.green} aria-hidden />}
      </View>
      {result && children}
    </Row>
  );
}

export function PlanningOptionIcon({ category, size = 28 }: { category: Category; size?: number }) {
  const { semanticColors: colors } = useTheme();
  if (category !== "Social" && category !== "Other") return <BeaconIcon category={category} size={size} />;
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: colors.surfaceSelected,
      alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <List size={Math.round(size * 0.58)} strokeWidth={1.8} color={colors.accent} />
    </View>
  );
}

export function PlanningResultBar({ total, maximum, tone }: { total: number; maximum: number; tone?: string }) {
  const { colors } = useTheme();
  return (
    <View aria-hidden style={{ height: 4, borderRadius: 3, overflow: "hidden", backgroundColor: colors.line }}>
      <View style={{ height: 4, width: `${maximum ? Math.min(100, (total / maximum) * 100) : 0}%`, backgroundColor: tone ?? colors.green }} />
    </View>
  );
}

export function PlanningResultPanel({ title, summary, icon, children }: {
  title: string;
  summary?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const { styles, semanticColors: c } = useTheme();
  return (
    <View style={{ gap: 12, padding: 12, borderRadius: 17, backgroundColor: c.surface,
      borderColor: c.border, borderWidth: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 7 }}>
        {icon}
        <Text accessibilityRole="header" style={[styles.body, { fontSize: 16, lineHeight: 22, fontWeight: "700", flexGrow: 1, flexShrink: 1 }]}>{title}</Text>
        {!!summary && <Text style={[styles.label, { color: c.warning }]}>{summary}</Text>}
      </View>
      {children}
    </View>
  );
}
