import React from "react";
import { View } from "react-native";
import PickerField from "@/components/PickerField";

export type QuietHoursPickerProps = {
  start: number;
  end: number;
  onStart: (hour: number) => void;
  onEnd: (hour: number) => void;
};
export default function QuietHoursPicker({
  start,
  end,
  onStart,
  onEnd,
}: QuietHoursPickerProps) {
  return (
    <View style={{ gap: 12 }}>
      <PickerField
        mode="hour"
        label="Quiet hours start"
        value={String(start).padStart(2, "0") + ":00"}
        onChange={(v) => onStart(Number(v.slice(0, 2)))}
      />
      <PickerField
        mode="hour"
        label="Quiet hours end"
        value={String(end).padStart(2, "0") + ":00"}
        onChange={(v) => onEnd(Number(v.slice(0, 2)))}
      />
    </View>
  );
}
