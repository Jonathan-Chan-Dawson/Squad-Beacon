import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Plus } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBeacon } from "@/src/shared/store";
import { useTheme } from "@/src/shared/ui";
import YourBeacons from "@/src/features/beacons/screens/YourActivityScreen";
import { livingPlansEnabled } from "@/src/features/plans/livingPlans";
import PlansScreen from "@/src/features/plans/PlansScreen";
import CalendarScreen from "@/src/features/beacons/screens/CalendarScreen";
import { PrimaryTab } from "@/src/shared/NavigationTabs";
import { ActivityEmbedded } from "./ActivityFrame";

export type ActivityTab = "beacons" | "plans" | "calendar";
export function activityTab(
  value: unknown,
  fallback: ActivityTab,
): ActivityTab {
  return value === "beacons" || value === "plans" || value === "calendar"
    ? value
    : fallback;
}
export default function YourActivityWorkspace({
  initialTab = "beacons",
}: {
  initialTab?: ActivityTab;
}) {
  const { userId, demo, viewerEpoch } = useBeacon();
  return (
    <Workspace
      key={`${userId}:${demo}:${viewerEpoch}`}
      initialTab={initialTab}
    />
  );
}
function Workspace({ initialTab }: { initialTab: ActivityTab }) {
  const params = useLocalSearchParams();
  const { data } = useBeacon();
  const newPlan = React.useRef<(() => void) | null>(null);
  const selected = activityTab(params.tab, initialTab);
  const [visited, setVisited] = useState<ActivityTab[]>([selected]);
  if (!visited.includes(selected))
    setVisited((current) => [...current, selected]);
  const { semanticColors: c, tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const tabs = ["beacons", "plans", "calendar"] as const;
  const change = (tab: ActivityTab) => router.setParams({ tab });
  return (
    <View
      testID="your-activity-workspace"
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      <View
        style={{
          paddingTop: insets.top,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        }}
      >
        <View
          testID="activity-header-column"
          style={{
            width: "100%",
            maxWidth: tokens.layout.contentMaxWidth,
            alignSelf: "center",
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: tokens.layout.screenGutter,
            minHeight: 54,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              selected === "beacons" ? "Back to Beacons" : "Back"
            }
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.replace("/(tabs)/activities")
            }
            style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}
          >
            <ArrowLeft size={22} color={c.textPrimary} />
          </Pressable>
          <Text
            testID="your-activity-header"
            accessibilityRole="header"
            style={{ color: c.textPrimary, ...tokens.type.title, flex: 1 }}
          >
            Your Activity
          </Text>
          {(selected === "beacons" || (selected === "plans" && livingPlansEnabled(data))) && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={selected === "beacons" ? "Create Beacon" : "+ New Plan"}
              onPress={() => selected === "beacons" ? router.push("/create") : newPlan.current?.()}
              style={({ pressed }) => ({
                flexDirection: "row", alignItems: "center", justifyContent: "center",
                minHeight: 44, minWidth: 44, gap: 4, opacity: pressed ? 0.6 : 1,
              })}
            >
              <Plus size={18} color={c.accent} />
              <Text style={{ ...tokens.type.secondary, fontWeight: "700", color: c.accent }}>
                {selected === "beacons" ? "Create" : "New Plan"}
              </Text>
            </Pressable>
          )}
        </View>
        <View
          style={{
            width: "100%",
            maxWidth: tokens.layout.contentMaxWidth,
            alignSelf: "center",
            paddingHorizontal: tokens.layout.screenGutter,
          }}
        >
          <View
            testID="activity-segmented-tabs"
            accessibilityRole="tablist"
            accessibilityLabel="Your Activity views"
            style={{
              flexDirection: "row",
              alignSelf: "center",
              width: "100%",
              maxWidth: 360,
              justifyContent: "space-around",
            }}
          >
            {tabs.map((tab) => (
              <PrimaryTab
                key={tab}
                role="tab"
                label={
                  tab === "beacons"
                    ? "Beacons"
                    : tab === "plans"
                      ? "Plans"
                      : "Calendar"
                }
                selected={selected === tab}
                onPress={() => change(tab)}
              />
            ))}
          </View>
        </View>
      </View>
      <ActivityEmbedded.Provider value>
        {tabs
          .filter((tab) => visited.includes(tab) || selected === tab)
          .map((tab) => (
            <View
              key={tab}
              accessibilityElementsHidden={selected !== tab}
              importantForAccessibility={
                selected === tab ? "auto" : "no-hide-descendants"
              }
              style={{ flex: 1, display: selected === tab ? "flex" : "none" }}
            >
              {tab === "beacons" ? (
                <YourBeacons />
              ) : tab === "plans" ? (
                <PlansScreen newPlan={newPlan} />
              ) : (
                <CalendarScreen />
              )}
            </View>
          ))}
      </ActivityEmbedded.Provider>
    </View>
  );
}
