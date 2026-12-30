import { CreationRowGroup, CreationRowIcon } from "@/src/features/beacons/components/CreationControls";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowDown, ArrowUp, CalendarClock, Plus, Trash2 } from "lucide-react-native";
import { randomUUID } from "expo-crypto";
import DateField from "@/components/DateField";
import { CreationPicker } from "@/src/features/beacons/components/CreationPicker";
import { Button, Txt, useTheme } from "@/src/shared/ui";
import { ActionRow } from "@/src/shared/ContextMenu";
import { nextHourlyPlanningSlot } from "./connected";
import {
  planningTimeSummary,
  planningZoneLabel,
} from "./creationTiming";
import { PlanningCreationRow } from "./PlanningCreationFields";
import type { PlanningSlot } from "./types";

export function PlanningTimeSlots({
  slots,
  timezone,
  now,
  deadline,
  duration,
  onChange,
}: {
  slots: PlanningSlot[];
  timezone: string;
  now: number;
  deadline: string;
  duration?: Partial<Pick<PlanningSlot, "starts_at" | "ends_at">>;
  onChange: (slots: PlanningSlot[]) => void;
}) {
  const { colors, styles } = useTheme();
  const [editing, setEditing] = useState<{
    original?: string;
    slot: PlanningSlot;
    adjusted?: boolean;
  }>();
  const [valid, setValid] = useState({ start: true, end: true });
  const slot = editing?.slot;
  const editingIndex = slots.findIndex((option) => option.id === editing?.original);
  const zoneLabel = slot && planningZoneLabel(slot.timezone, now);
  function open(next?: NonNullable<typeof editing>) {
    setValid({ start: true, end: true });
    setEditing(next);
  }
  function add() {
    const basis = Math.max(now, Date.parse(deadline) || now);
    open(nextHourlyPlanningSlot(slots, basis, randomUUID, timezone, duration));
  }
  function move(offset: number) {
    const next = [...slots];
    const [option] = next.splice(editingIndex, 1);
    next.splice(editingIndex + offset, 0, option);
    onChange(next);
    open();
  }
  function update(field: "starts_at" | "ends_at", value: string) {
    setEditing((current) => {
      if (!current) return current;
      const next = { ...current.slot, [field]: value };
      if (field === "starts_at") {
        const previousDuration =
          Date.parse(current.slot.ends_at) - Date.parse(current.slot.starts_at);
        if (previousDuration > 0)
          next.ends_at = new Date(
            Date.parse(value) + previousDuration,
          ).toISOString();
      }
      return { ...current, slot: next, adjusted: field === "starts_at" ? false : current.adjusted };
    });
    if (field === "starts_at")
      setValid((current) => ({ ...current, end: true }));
  }
  const start = Date.parse(slot?.starts_at ?? "");
  const end = Date.parse(slot?.ends_at ?? "");
  const issue =
    !slot || !valid.start || !valid.end
      ? ""
      : start <= Math.max(now, Date.parse(deadline))
        ? "Choose a start after responses close."
        : end - start < 300000 || end - start > 86400000
          ? "Choose an end 5 minutes to 24 hours after the start."
          : slots.some(
                (row) =>
                  row.id !== editing?.original &&
                  Date.parse(row.starts_at) === start &&
                  Date.parse(row.ends_at) === end,
              )
            ? "You already added this time."
            : "";
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingVertical: 6 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.h2, { fontSize: 15 }]}>Proposed times</Text>
          {slots.length < 2 && <Text style={[styles.muted, { fontSize: 12, lineHeight: 16 }]}>
            {slots.length ? "Add one more option." : "Offer at least two times."}
          </Text>}
        </View>
        {slots.length < 10 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Add a time" onPress={add}
            style={({ pressed }) => ({
              flexDirection: "row", gap: 5, alignItems: "center", minHeight: 44, paddingHorizontal: 10,
              borderRadius: 12, backgroundColor: colors.surfaceSelected, opacity: pressed ? 0.55 : 1,
            })}
          >
            <Plus size={16} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: "600", fontSize: 13 }}>Add a time</Text>
          </Pressable>
        )}
      </View>
      {slots.length ? (
        <CreationRowGroup>
        {slots.map((option) => {
          const [date, ...times] = planningTimeSummary(option.starts_at, option.timezone, now, option.ends_at).split(" · ");
          const zone = planningZoneLabel(option.timezone, Date.parse(option.starts_at));
          return <PlanningCreationRow
            key={option.id}
            label={times.join(" · ") || date}
            summary={times.length ? [date, zone].filter(Boolean).join(" · ") : undefined}
            actionLabel="Edit time"
            icon={<CreationRowIcon icon={CalendarClock} />}
            onPress={() => open({ original: option.id, slot: option })}
          />;
        })}
        </CreationRowGroup>
      ) : null}
      <CreationPicker
        centered
        visible={!!editing}
        title={editing?.original ? "Edit time" : "Add a time"}
        onClose={() => open()}
        footer={<Button compact secondary title="Close" onPress={() => open()} />}
      >
        {!!slot && (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", justifyContent: "space-between" }}>
              {!!zoneLabel && <Txt muted>{zoneLabel}</Txt>}
              {Number.isFinite(end - start) && end > start && <Txt muted>{Math.round((end - start) / 60000)} min</Txt>}
            </View>
            {editing?.adjusted && <Txt muted>Suggested one hour after the response deadline or current time, whichever is later.</Txt>}
            <DateField
              label="Starts"
              timezone={slot.timezone}
              showTimezone={false}
              value={slot.starts_at}
              onChange={(value) => update("starts_at", value)}
              onValidityChange={(start) =>
                setValid((current) => ({ ...current, start }))
              }
            />
            <DateField
              label="Ends"
              timezone={slot.timezone}
              showTimezone={false}
              value={slot.ends_at}
              onChange={(value) => update("ends_at", value)}
              onValidityChange={(end) =>
                setValid((current) => ({ ...current, end }))
              }
            />
            {!!issue && (
              <Text accessibilityRole="alert" style={styles.error}>
                {issue}
              </Text>
            )}
            <Button
              title={editing?.original ? "Save time" : "Add this time"}
              disabled={!valid.start || !valid.end || !!issue}
              onPress={() => {
                const original = editing?.original;
                onChange(
                  original
                      ? slots.map((row) =>
                        row.id !== original || (Date.parse(row.starts_at) === start && Date.parse(row.ends_at) === end)
                          ? row
                          : { ...slot, id: randomUUID() },
                      )
                    : [...slots, slot],
                );
                open();
              }}
            />
            {!!editing?.original && (
              <View>
                {editingIndex > 0 && <ActionRow label="Move up" icon={<ArrowUp size={17} color={colors.muted} />} onPress={() => move(-1)} />}
                {editingIndex >= 0 && editingIndex < slots.length - 1 && <ActionRow label="Move down" icon={<ArrowDown size={17} color={colors.muted} />} onPress={() => move(1)} />}
                <ActionRow label="Remove time" danger icon={<Trash2 size={17} color={colors.danger} />} onPress={() => {
                  onChange(slots.filter((row) => row.id !== editing.original));
                  open();
                }} />
              </View>
            )}
          </View>
        )}
      </CreationPicker>
    </View>
  );
}
