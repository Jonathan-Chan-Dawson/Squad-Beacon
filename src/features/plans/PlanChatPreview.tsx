import React from "react";
import { Pressable, Text, View } from "react-native";
import { Route } from "lucide-react-native";
import { RowChevron } from "@/src/shared/RowChevron";
import { router } from "expo-router";
import { useBeacon } from "@/src/shared/store";
import { Txt, useTheme } from "@/src/shared/ui";
import { canReadMapPlan } from "@/src/features/maps/contextFilters";
import { PlanningResponseControls } from "@/src/features/planning/PlanningResponseControls";
import { planStops, stopActivity, stopThread } from "./livingPlans";

export function PlanChatPreview({ planId }: { planId: string }) {
  const { data, userId } = useBeacon();
  const { semanticColors: colors } = useTheme();
  const plan = data.plans.find((p) => p.id === planId);
  if (!plan || !userId || !canReadMapPlan(data, plan, userId))
    return <Txt muted>Plan no longer available</Txt>;
  const stops = planStops(data, plan, userId);
  const confirmed = stops.filter((s) => !!stopActivity(data, s, userId)).length;
  const threads = stops
    .map((s) => stopThread(data, s, userId))
    .filter((t) => t && t.status === "open" && !t.materialized_activity_id);
  const next = threads[0];
  return (
    <View style={{ gap: 6, padding: 10, borderRadius: 15, backgroundColor: colors.surface }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={plan.title}
        style={({ pressed }) => ({
          flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44,
          opacity: pressed ? 0.72 : 1,
        })}
        onPress={() =>
          router.push({ pathname: "/plan/[id]", params: { id: plan.id } })
        }
      >
        <View style={{ width: 38, height: 38, backgroundColor: colors.surfaceRaised, borderRadius: 11, alignItems: "center", justifyContent: "center" }}>
          <Route color={colors.accent} size={19} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: "600" }} numberOfLines={2}>{plan.title}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            {confirmed} confirmed · {threads.length} {threads.length === 1 ? "decision" : "decisions"} pending
          </Text>
        </View>
        <RowChevron compact color={colors.textSecondary} />
      </Pressable>
      {next && (
        <PlanningResponseControls
          threadId={next.id}
          expanded={false}
          compactPing
          onOpen={() =>
            router.push({ pathname: "/plan/[id]", params: { id: plan.id } })
          }
        />
      )}
    </View>
  );
}
