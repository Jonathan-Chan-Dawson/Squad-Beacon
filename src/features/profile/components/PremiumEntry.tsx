import React from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { Button, Txt, useTheme } from "@/src/shared/ui";
import { useBeacon } from "@/src/shared/store";
import { resolvePersonalEntitlements } from "@/src/shared/entitlements";
import { boostBalance } from "@/src/features/people/squadBoosts";
import { ProfileLink } from "@/src/features/people/components/ProfilePrimitives";

export function PremiumHeaderButton({
  compact = false,
}: { compact?: boolean } = {}) {
  const { semanticColors: colors, tokens } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="BEACON+ · Explore benefits"
      onPress={() => router.push("/settings/premium")}
      style={({ pressed }) => ({
        minHeight: tokens.layout.minTapTarget,
        minWidth: 44,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          minHeight: 28,
          paddingHorizontal: tokens.space.sm,
          borderRadius: tokens.radius.xs,
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.space.xs,
          backgroundColor: colors.surfaceSelected,
        }}
      >
        <Sparkles size={compact ? 18 : 13} color={colors.accent} />
        {!compact && (
          <Text
            style={{ color: colors.accent, fontSize: 12, fontWeight: "700" }}
          >
            BEACON+
          </Text>
        )}
      </View>
    </Pressable>
  );
}

export function PersonalMembershipSummary({
  management = false,
}: {
  management?: boolean;
}) {
  const { data, userId } = useBeacon();
  const { semanticColors: colors } = useTheme();
  if (!userId || data.viewer_id !== userId) return null;
  const e = resolvePersonalEntitlements(data, userId);
  const balance = boostBalance(data, userId);
  return (
    <View testID="personal-membership-summary" style={{ gap: 4 }}>
      {management ? (
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          <Sparkles size={21} color={colors.accent} />
          <Text
            style={{
              flex: 1,
              color: colors.textPrimary,
              fontSize: 20,
              fontWeight: "700",
            }}
          >
            {e.name}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
            {e.source === "simulated" ? "Demo simulation" : "Your plan"}
          </Text>
        </View>
      ) : (
        <ProfileLink
          title={e.tier === "free" ? "Free · Explore BEACON+" : e.name}
          detail={
            e.tier === "free"
              ? "Compare templates, hosting tools and Squad Boosts."
              : e.tier === "pro"
                ? "Unlimited templates, live schedules and check-in."
                : "More templates, shared lists and custom timers."
          }
          icon={<Sparkles size={20} color={colors.accent} />}
          onPress={() => router.push("/settings/premium")}
        />
      )}
      {!management && e.source === "simulated" && (
        <Txt muted>Demo simulation</Txt>
      )}
      {e.squadBoosts > 0 && (
        <View style={{ gap: 6 }}>
          <Txt muted>
            {e.squadBoostStatus === "available"
              ? `${balance.available} of ${balance.allowance} Squad Boost slots available${balance.cooling ? ` · ${balance.cooling} waiting to become available` : ""}`
              : `${e.squadBoosts} included Squad Boost slots · Coming soon`}
          </Txt>
          {!management && e.squadBoostStatus === "available" && (
            <Button
              compact
              secondary
              title="Manage Squad Boosts"
              onPress={() => router.push("/squad-boosts")}
            />
          )}
        </View>
      )}
    </View>
  );
}
