import React from "react";
import { Pressable, Text, View } from "react-native";
import { Check, ChevronRight, LockKeyhole } from "lucide-react-native";
import { router } from "expo-router";
import type { Activity } from "@/src/shared/types";
import {
  premiumFeatures,
  type PremiumFeature,
} from "@/src/shared/premiumFeatures";
import { useBeacon } from "@/src/shared/store";
import { useTheme } from "@/src/shared/ui";
import { premiumAccessPresentation } from "../premiumPresentation";

/** Access is informational. Each editor still checks roles and capabilities. */
export function PremiumFeatureHint({
  feature,
  activity,
  compact = false,
}: {
  feature: PremiumFeature;
  activity?: Pick<Activity, "id" | "owner_id">;
  compact?: boolean;
}) {
  const { data } = useBeacon();
  const { semanticColors: colors } = useTheme();
  const access = premiumAccessPresentation(data, feature, activity);
  const label = premiumFeatures[feature].label
    .replace("Agendas", "Schedules")
    .replace("Agenda", "Schedule");
  const status = [
    access.label,
    access.grace_until &&
      `until ${new Date(access.grace_until).toLocaleDateString()}`,
    access.simulated && "Demo",
  ]
    .filter(Boolean)
    .join(" · ");
  const action = access.available
    ? "Membership details"
    : "Explore BEACON+ benefits";
  const id = `premium-access-${feature}`;
  if (compact || access.status !== "available") {
    return (
      <Text
        testID={id}
        style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18 }}
      >
        {label} · {status}
      </Text>
    );
  }
  const Glyph = access.available ? Check : LockKeyhole;
  return (
    <Pressable
      testID={id}
      accessibilityRole="button"
      accessibilityLabel={action}
      accessibilityHint={`${label}. ${status}. ${access.detail}`}
      onPress={() =>
        router.push({ pathname: "/settings/premium", params: { feature } })
      }
      style={({ pressed }) => ({
        minHeight: 46,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 4,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Glyph size={17} color={colors.accent} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={{
            fontSize: 14,
            lineHeight: 19,
            fontWeight: "600",
            color: colors.textPrimary,
          }}
        >
          {label}
        </Text>
        <Text style={{ fontSize: 13, lineHeight: 18, color: colors.accent }}>
          {status}
        </Text>
      </View>
      <ChevronRight size={17} color={colors.accent} />
    </Pressable>
  );
}
