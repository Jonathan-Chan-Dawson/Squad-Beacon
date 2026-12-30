import React, { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { CalendarDays, Pencil } from "lucide-react-native";
import DateField from "@/components/DateField";
import { ChoiceStrip } from "@/src/shared/ChoiceStrip";
import { DurationControl } from "@/src/shared/DurationControl";
import { Button, useTheme } from "@/src/shared/ui";
import { CreationRowIcon } from "./CreationControls";
import {
  creationPresetStart,
  creationScheduleSummary,
  creationStartChoices,
  type CreationStartChoice,
} from "../createTiming";

export function CreationTimingFields({
  now,
  starts,
  ends,
  timezone,
  when,
  minutes,
  expanded,
  dateError,
  durationError,
  onExpand,
  onPreset,
  onStart,
  onEnd,
  onDuration,
  onDateValidity,
}: {
  now: number;
  starts: number;
  ends: string;
  timezone: string;
  when: string;
  minutes: number;
  expanded: boolean;
  dateError: string;
  durationError: string;
  onExpand(open: boolean): void;
  onPreset(
    choice: Exclude<CreationStartChoice, "Choose date">,
    value: number,
  ): void;
  onStart(value: string): void;
  onEnd(value: string): boolean;
  onDuration(value: number): void;
  onDateValidity(field: "start" | "end", valid: boolean): void;
}) {
  const { styles, colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 360;
  const [durationRevision, setDurationRevision] = useState(0);
  const schedule = React.useMemo(
    () => creationScheduleSummary(starts, ends, timezone, now),
    [starts, ends, timezone, now],
  );
  const laterAvailable = React.useMemo(
    () => creationPresetStart("Later today", now, timezone) != null,
    [now, timezone],
  );
  const zoneName = React.useMemo(() =>
    new Intl.DateTimeFormat(undefined, {
      timeZone: timezone,
      timeZoneName: "longGeneric",
    })
      .formatToParts(starts)
      .find((part) => part.type === "timeZoneName")?.value ?? timezone, [starts, timezone]);
  return (
    <View style={{ gap: 6 }} testID="inline-beacon-timing">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Start time: Choose date"
        accessibilityValue={{ text: `${schedule}, ${zoneName}` }}
        aria-expanded={expanded}
        accessibilityState={{
          expanded,
          selected: when === "Choose date" || when === "Pick time",
        }}
        onPress={() => onExpand(true)}
        style={({ pressed }) => ({
          minHeight: 48,
          flexDirection: "row",
          alignItems: "center",
          gap: 9,
          opacity: pressed ? 0.72 : 1,
        })}
      >
        <CreationRowIcon icon={CalendarDays} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={[
              styles.body,
              { fontWeight: "600", fontSize: 15, lineHeight: 19, fontVariant: ["tabular-nums"] },
              compact && { fontSize: 14 },
            ]}
          >
            {schedule}
          </Text>
          <Text style={[styles.muted, { fontSize: 12 }]}>
            {zoneName}
            {when === "Now" ? " · Starts when posted" : ""}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Pencil size={14} color={colors.green} />
          {!compact && <Text style={{ color: colors.accent, fontSize: 13, fontWeight: "600" }}>Edit</Text>}
        </View>
      </Pressable>
      <ChoiceStrip
        buttons
        label="Start time"
        choices={creationStartChoices
          .filter((choice) => choice !== "Choose date")
          .map((choice) => ({
            label: choice,
            accessibilityLabel: `Start time: ${choice}`,
            selected: choice === when,
            disabled:
              choice === "Later today" &&
              !laterAvailable,
            onPress: () => {
              const value = creationPresetStart(choice, Date.now(), timezone);
              if (value != null) {
                onPreset(choice, value);
                onExpand(false);
              }
            },
          }))}
      />
      {expanded && (
        <View style={{ gap: 8 }}>
          <DateField
            label="Starts"
            value={new Date(starts).toISOString()}
            timezone={timezone}
            showTimezone={false}
            onChange={onStart}
            onValidityChange={(valid) => onDateValidity("start", valid)}
          />
          <DateField
            label="Ends"
            value={ends}
            timezone={timezone}
            showTimezone={false}
            onChange={(value) => {
              if (onEnd(value)) setDurationRevision((revision) => revision + 1);
            }}
            onValidityChange={(valid) => onDateValidity("end", valid)}
          />
          {!!dateError && (
            <Text accessibilityRole="alert" style={styles.error}>
              {dateError}
            </Text>
          )}
          <Button
            compact
            secondary
            title={dateError ? "Discard invalid time edit" : "Hide exact time"}
            onPress={() => onExpand(false)}
          />
        </View>
      )}
      <DurationControl
        key={durationRevision}
        label="How long?"
        value={minutes}
        onChange={onDuration}
      />
      {!!durationError && (
        <Text accessibilityRole="alert" style={styles.error}>
          {durationError}
        </Text>
      )}
    </View>
  );
}
