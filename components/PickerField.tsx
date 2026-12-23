import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
} from "lucide-react-native";
import { Dialog } from "@/src/shared/Dialogs";
import { Button, useTheme } from "@/src/shared/ui";

const pad = (n: number) => String(n).padStart(2, "0");
const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const months = range(12).map((i) =>
  new Date(2000, i, 1).toLocaleDateString("en", { month: "short" }),
);
type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  mode?: "date" | "birth" | "time" | "hour";
  clearLabel?: string;
  disabled?: boolean;
  compact?: boolean;
};

function Choice({
  label,
  text,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  text: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { semanticColors: c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        minWidth: label === "AM" || label === "PM" ? 44 : undefined,
        justifyContent: "center",
        alignItems: "center",
        borderRadius: 12,
        backgroundColor: selected
          ? c.accent
          : pressed
            ? c.surfaceRaised
            : "transparent",
        opacity: disabled ? 0.35 : 1,
      })}
    >
      <Text
        style={{
          fontSize: 15,
          fontWeight: selected ? "700" : "500",
          color: selected ? c.onAccent : c.textPrimary,
          fontVariant: ["tabular-nums"],
        }}
      >
        {text}
      </Text>
    </Pressable>
  );
}

function Calendar({ value, mode, onChange }: Props) {
  const { semanticColors: c, styles } = useTheme();
  const now = new Date();
  const birth = mode === "birth";
  const [year, month] = value.split("-").map(Number);
  const [cursor, setCursor] = useState(
    new Date(
      year || now.getFullYear() - (birth ? 24 : 0),
      month ? month - 1 : now.getMonth(),
      1,
    ),
  );
  const [panel, setPanel] = useState<"year" | "month" | "day">(
    birth ? "year" : "day",
  );
  const y = cursor.getFullYear(),
    m = cursor.getMonth();
  const first = cursor.getDay(),
    days = new Date(y, m + 1, 0).getDate();
  const anchor = birth
    ? now.getFullYear() - 39 + Math.ceil((y - now.getFullYear() + 16) / 24) * 24
    : Math.floor(y / 24) * 24;
  const move = (step: number) =>
    setCursor(
      new Date(
        y + (panel === "year" ? 24 * step : panel === "month" ? step : 0),
        m + (panel === "day" ? step : 0),
        1,
      ),
    );
  const cols = panel === "day" ? 7 : panel === "month" ? 3 : 4;
  const rows =
    panel === "day" ? Math.ceil((days + first) / 7) : panel === "month" ? 4 : 6;
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {[-1, 0, 1].map((dir) => {
          const Icon = dir < 0 ? ChevronLeft : ChevronRight;
          const blocked =
            birth &&
            (dir > 0
              ? panel === "year"
                ? anchor + 23 >= now.getFullYear()
                : y >= now.getFullYear() &&
                  (panel === "month" || m >= now.getMonth())
              : panel === "year" && anchor <= now.getFullYear() - 121);
          return dir ? (
            <Pressable
              key={dir}
              accessibilityRole="button"
              disabled={blocked}
              accessibilityLabel={
                (dir < 0 ? "Previous " : "Next ") +
                (panel === "year"
                  ? "years"
                  : panel === "month"
                    ? "year"
                    : "month")
              }
              onPress={() => move(dir)}
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
                opacity: blocked ? 0.25 : 1,
              }}
            >
              <Icon size={20} color={c.accent} />
            </Pressable>
          ) : panel === "year" ? (
            <Text key={0} style={styles.label}>
              {anchor} – {anchor + 23}
            </Text>
          ) : (
            <View
              key={0}
              style={{
                flexDirection: "row",
                gap: 12,
                flexWrap: "wrap",
                flexShrink: 1,
              }}
            >
              {panel === "day" && (
                <Choice
                  label="Choose month"
                  text={months[m]}
                  onPress={() => setPanel("month")}
                />
              )}
              <Choice
                label="Choose year"
                text={String(y)}
                onPress={() => setPanel("year")}
              />
            </View>
          );
        })}
      </View>
      {panel === "day" && (
        <View style={{ flexDirection: "row" }}>
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((s) => (
            <Text
              key={s}
              style={[styles.muted, { flex: 1, textAlign: "center" }]}
            >
              {s}
            </Text>
          ))}
        </View>
      )}
      {range(rows).map((row) => (
        <View key={row} style={{ flexDirection: "row" }}>
          {range(cols).map((col) => {
            const i = row * cols + col,
              day = i - first + 1,
              n = anchor + i;
            const iso = y + "-" + pad(m + 1) + "-" + pad(day);
            return (
              <View key={col} style={{ flex: 1 }}>
                {panel === "year" ? (
                  <Choice
                    label={String(n)}
                    text={String(n)}
                    selected={year === n}
                    disabled={
                      birth &&
                      (n < now.getFullYear() - 121 || n > now.getFullYear())
                    }
                    onPress={() => {
                      setCursor(new Date(n, m, 1));
                      setPanel("month");
                    }}
                  />
                ) : panel === "month" ? (
                  <Choice
                    label={months[i]}
                    text={months[i]}
                    selected={year === y && month === i + 1}
                    disabled={
                      birth && y === now.getFullYear() && i > now.getMonth()
                    }
                    onPress={() => {
                      setCursor(new Date(y, i, 1));
                      setPanel("day");
                    }}
                  />
                ) : (
                  day > 0 &&
                  day <= days && (
                    <Choice
                      label={iso}
                      text={String(day)}
                      selected={value === iso}
                      disabled={birth && new Date(y, m, day) > now}
                      onPress={() => onChange(iso)}
                    />
                  )
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Clock({ value, mode, onChange }: Props) {
  const { styles } = useTheme();
  const [h, m] = value.split(":").map(Number);
  const [hour, setHour] = useState(h || 0);
  const [minute, setMinute] = useState(m || 0);
  const [exact, setExact] = useState(false);
  const [part, setPart] = useState<"hour" | "minute">("hour");
  const values =
    part === "hour"
      ? range(12).map((i) => i + 1)
      : exact
        ? range(60)
        : range(12).map((i) => 5 * i);
  return (
    <View style={{ gap: 12 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <Button
          secondary={part !== "hour"}
          title={pad(hour % 12 || 12)}
          accessibilityLabel="Choose hour"
          onPress={() => setPart("hour")}
        />
        {mode !== "hour" && (
          <>
            <Text style={styles.label}>:</Text>
            <Button
              secondary={part !== "minute"}
              title={pad(minute)}
              accessibilityLabel="Choose minute"
              onPress={() => setPart("minute")}
            />
          </>
        )}
        {["AM", "PM"].map((s, i) => (
          <Choice
            key={s}
            label={s}
            text={s}
            selected={Math.floor(hour / 12) === i}
            onPress={() => setHour((hour % 12) + i * 12)}
          />
        ))}
      </View>
      <Text style={styles.muted}>{part === "hour" ? "Hour" : "Minute"}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {values.map((n) => (
          <View key={n} style={{ width: values.length > 12 ? "20%" : "25%" }}>
            <Choice
              label={part + " " + n}
              text={part === "minute" ? pad(n) : String(n)}
              selected={n === (part === "hour" ? hour % 12 || 12 : minute)}
              onPress={() => {
                if (part === "minute") setMinute(n);
                else {
                  setHour((n % 12) + (hour >= 12 ? 12 : 0));
                  if (mode !== "hour") setPart("minute");
                }
              }}
            />
          </View>
        ))}
      </View>
      {part === "minute" && (
        <Button
          secondary
          title={exact ? "Five-minute steps" : "All minutes"}
          onPress={() => setExact(!exact)}
        />
      )}
      <Button
        title="Done"
        onPress={() => onChange(pad(hour) + ":" + pad(minute))}
      />
    </View>
  );
}

export default function PickerField(props: Props) {
  const { label, value, mode, clearLabel, disabled, compact, onChange } = props;
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { styles, semanticColors: c } = useTheme();
  const time = mode === "time" || mode === "hour";
  const Icon = time ? Clock3 : CalendarDays;
  const date = new Date(time ? "2000-01-01T" + value : value + "T12:00");
  const display = !Number.isFinite(date.getTime())
    ? time
      ? "Choose time"
      : "Choose date"
    : time
      ? date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : date.toLocaleDateString([], {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
  const editor = {
    ...props,
    onChange: (next: string) => {
      setOpen(false);
      onChange(next);
    },
  };
  return (
    <View style={{ gap: 6, flexGrow: compact ? 1 : 0 }}>
      {!compact && <Text style={styles.label}>{label}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: display }}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => {
          setMounted(true);
          setOpen(true);
        }}
        style={({ pressed }) => ({
          minHeight: 48,
          borderWidth: 1,
          borderColor: open ? c.accent : c.border,
          borderRadius: 12,
          backgroundColor: pressed ? c.surfaceRaised : c.surface,
          paddingHorizontal: 12,
          paddingVertical: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        })}
      >
        <Icon size={18} color={c.accent} />
        <Text
          style={{
            flexShrink: 1,
            flexGrow: 1,
            fontSize: 15,
            color: value ? c.textPrimary : c.textSecondary,
          }}
        >
          {display}
        </Text>
        <ChevronDown size={16} color={c.textSecondary} />
      </Pressable>
      {!!value && clearLabel && (
        <Button
          compact
          secondary
          title={clearLabel}
          onPress={() => onChange("")}
        />
      )}
      {mounted && (
        <Dialog
          visible={open}
          onDismiss={() => setMounted(false)}
          title={label}
          footer={
            <Button secondary title="Cancel" onPress={() => setOpen(false)} />
          }
          onClose={() => setOpen(false)}
        >
          {open && (time ? <Clock {...editor} /> : <Calendar {...editor} />)}
        </Dialog>
      )}
    </View>
  );
}
