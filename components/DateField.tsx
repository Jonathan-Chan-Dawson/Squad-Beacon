import PickerField from "@/components/PickerField";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { useTheme } from "@/src/shared/ui";
import {
  localDateTimeField,
  parseLocalDateTimeField,
  type DateTimeFieldProps,
} from "@/src/shared/dateTime";

export default function DateField({
  label,
  value,
  onChange,
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  showTimezone = true,
  onValidityChange,
}: DateTimeFieldProps) {
  const { styles } = useTheme();
  const source = value + ":" + timezone;
  const [edit, setEdit] = useState(() => ({
    source,
    local: localDateTimeField(value, timezone),
    error: "",
  }));
  if (edit.source !== source)
    setEdit({ source, local: localDateTimeField(value, timezone), error: "" });
  const { local, error } = edit;
  const fieldLabel =
    label === "Starts" ? "Start" : label === "Ends" ? "End" : label;
  const [day, time] = local.split("T");
  function change(next: string) {
    try {
      const instant =
        next === localDateTimeField(value, timezone) && next
          ? value
          : parseLocalDateTimeField(next, timezone);
      setEdit({ source, local: next, error: "" });
      onChange(instant);
      onValidityChange?.(true);
    } catch (failure) {
      setEdit({
        source,
        local: next,
        error:
          failure instanceof Error
            ? failure.message
            : "Choose a valid date and time.",
      });
      onValidityChange?.(false);
    }
  }
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <PickerField
          compact
          label={fieldLabel + " date"}
          value={day}
          onChange={(v) => change(v + "T" + (time || "12:00"))}
        />
        <PickerField
          compact
          label={fieldLabel + " time"}
          mode="time"
          value={time || ""}
          onChange={(v) =>
            change(
              (day ||
                localDateTimeField(new Date().toISOString(), timezone).slice(
                  0,
                  10,
                )) +
                "T" +
                v,
            )
          }
        />
      </View>
      {showTimezone && <Text style={styles.muted}>{timezone}</Text>}
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}
