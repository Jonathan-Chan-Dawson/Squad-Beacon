import React, { useState } from "react";
import { View } from "react-native";
import type { Activity, BeaconChecklistItem } from "@/src/shared/types";
import { useBeacon } from "@/src/shared/store";
import { resolvePremiumFeature } from "@/src/shared/entitlements";
import { Action, Button, Chips, Field, Txt } from "@/src/shared/ui";
import { PlanningDisclosure } from "@/src/features/planning/PlanningControls";

export function TaskCoordination({
  activity,
  item,
  tasks,
}: {
  activity: Activity;
  item: BeaconChecklistItem;
  tasks: BeaconChecklistItem[];
}) {
  const { data, act } = useBeacon();
  const [priority, setPriority] = useState(item.priority ?? "normal");
  const [prerequisite, setPrerequisite] = useState(
    item.prerequisite_id ?? null,
  );
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(8);
  if (!(data.is_demo || data.capabilities?.beacon_expansion)) return null;
  const plus = resolvePremiumFeature(
    data,
    "checklist_organization",
    activity,
  ).available;
  const pro = resolvePremiumFeature(
    data,
    "checklist_dependencies",
    activity,
  ).available;
  if (!plus && !item.prerequisite_id && item.priority !== "high") return null;
  const search = query.trim().toLowerCase();
  const earlierTasks = pro
    ? tasks.filter(
        (t) => t.id !== item.id && t.text.toLowerCase().includes(search),
      )
    : [];
  return (
    <PlanningDisclosure
      title="Priority & order"
      summary={
        priority === "high"
          ? "High priority"
          : prerequisite
            ? "Wait for an earlier task"
            : "Normal priority"
      }
    >
      {(plus || item.priority === "high") && (
        <Chips
          options={["Normal", "High"] as const}
          value={priority === "high" ? "High" : "Normal"}
          onChange={(value) =>
            setPriority(value === "High" ? "high" : "normal")
          }
          accessibilityPrefix="Task priority"
        />
      )}
      {((pro && tasks.length > 1) || prerequisite) && (
        <View style={{ gap: 6 }}>
          <Txt muted>
            Do this after:{" "}
            {tasks.find((t) => t.id === prerequisite)?.text ??
              (prerequisite ? "Load the prerequisite task to view it" : "None")}
          </Txt>
          {!!prerequisite && (
            <Button
              secondary
              title="Remove earlier task"
              onPress={() => setPrerequisite(null)}
            />
          )}
          {pro && (tasks.length > 6 || !!query) && (
            <Field
              label="Find an earlier task"
              value={query}
              onChangeText={(value) => {
                setQuery(value);
                setLimit(8);
              }}
            />
          )}
          {pro && search && !earlierTasks.length && (
            <Txt muted>No matching tasks.</Txt>
          )}
          {earlierTasks.slice(0, limit).map((t) => (
            <Button
              key={t.id}
              secondary
              title={`${t.id === prerequisite ? "Selected: " : "After "}${t.text}`}
              onPress={() => setPrerequisite(t.id)}
            />
          ))}
          {earlierTasks.length > limit && (
            <Button
              secondary
              title="Show more earlier tasks"
              onPress={() => setLimit((n) => n + 8)}
            />
          )}
        </View>
      )}
      <Action
        title="Save priority & order"
        run={() =>
          act("save_task_coordination", {
            id: item.id,
            priority,
            prerequisite_id: prerequisite,
            revision: item.coordination_revision ?? 0,
          })
        }
      />
    </PlanningDisclosure>
  );
}
