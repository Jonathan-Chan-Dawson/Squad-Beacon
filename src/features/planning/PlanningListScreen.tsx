import { randomUUID } from "expo-crypto";
import React from "react";
import { RowChevron } from "@/src/shared/RowChevron";
import { PlanningTypeIcon } from "./PlanningKindSelector";
import { planningKindLabels } from "./planningLabels";
import { Inbox } from "lucide-react-native";
import { Pressable, View, Text } from "react-native";
import { router } from "expo-router";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { Button, Empty, Screen, useTheme } from "@/src/shared/ui";
import { planningInbox, planningDestination } from "./inbox";

export default function PlanningListScreen() {
  const { data, userId } = useBeacon();
  const now = useNow();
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
    <Screen title="Planning management" eyebrow="" compactHeader create={false} showDemoNotice={false}>
      <Button
        compact
        secondary
        icon={<Inbox size={17} color={colors.ink} />}
        title="Responses & Invitations"
        onPress={() => router.push("/responses")}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["ping", "vote", "draw"] as const).map((kind) => (
          <Button
            key={kind}
            compact
            secondary
            title={`New ${kind}`}
            onPress={() =>
              router.push({
                pathname: "/planning/create",
                params: { kind, sessionId: randomUUID() },
              })
            }
          />
        ))}
      </View>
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
