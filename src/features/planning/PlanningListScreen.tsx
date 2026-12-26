import { randomUUID } from "expo-crypto";
import React from "react";
import { RowChevron } from "@/src/shared/RowChevron";
import { PlanningTypeIcon, PlanningModeMenu } from "./PlanningKindSelector";
import { planningKindLabels } from "./planningLabels";
import { Inbox, Plus } from "lucide-react-native";
import { Pressable, View, Text } from "react-native";
import { router } from "expo-router";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { Button, Empty, Screen, Sheet, useTheme } from "@/src/shared/ui";
import { planningInbox, planningDestination } from "./inbox";

export default function PlanningListScreen() {
  const { data, userId } = useBeacon();
  const now = useNow();
  const [creating, setCreating] = React.useState(false);
  const { styles, colors } = useTheme();
  const items = planningInbox(data, userId, now).filter(
    (item) =>
      item.manages ||
      item.thread.status !== "open" ||
      data.planning_proposals.some(
        (row) => row.thread_id === item.thread.id && row.author_id === userId,
      ),
  );
  return (
    <Screen title="Planning" eyebrow="" compactHeader create={false} showDemoNotice={false}
      headerAction={<Button title="New" compact icon={<Plus size={16} color={colors.onPrimary} />} onPress={() => setCreating(true)} />}>
      <Pressable accessibilityRole="button" accessibilityLabel="Responses & Invitations"
        style={{flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48}}
        onPress={() => router.push("/responses")}>
        <Inbox size={18} color={colors.green} />
        <Text style={[styles.body, {flex: 1, fontWeight: "600"}]}>Responses & Invitations</Text>
        <RowChevron color={colors.muted} />
      </Pressable>
      <Sheet title="Ask your group" visible={creating} onClose={() => setCreating(false)}>
        <PlanningModeMenu onSelect={kind => {
          setCreating(false);
          router.push({pathname: "/planning/create", params: {kind, sessionId: randomUUID()}});
        }} />
      </Sheet>
      {!items.length ? (
        <Empty
          title="No decisions to manage"
          body="Respond to decisions in Responses & Invitations, or create one for your group."
        />
      ) : (
        items.map((item) => (
          <Pressable
            key={item.thread.id}
            accessibilityRole="button"
            accessibilityLabel={item.thread.title + (item.manages ? ", Manage decision" : ", View decision")}
            onPress={() => router.push(planningDestination(item.thread.id, "manage"))}
            style={({ pressed }) => ({
              flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56,
              paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <PlanningTypeIcon kind={item.thread.kind} size={32} />
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text numberOfLines={2} style={[styles.body, { fontWeight: "600" }]}>{item.thread.title}</Text>
              <Text style={styles.muted}>
                {planningKindLabels[item.thread.kind]} · {item.thread.status.replaceAll("_", " ")}
                {item.actionable ? " · Organizer action needed" : ""}
              </Text>
            </View>
            <RowChevron color={colors.muted} />
          </Pressable>
        ))
      )}
    </Screen>
  );
}
