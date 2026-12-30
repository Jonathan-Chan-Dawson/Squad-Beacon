import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { CalendarClock, CalendarDays, Clock3, ChevronRight, Check, SlidersHorizontal, Users } from "lucide-react-native";
import DateField from "@/components/DateField";
import { CreationRow, CreationRowIcon } from "@/src/features/beacons/components/CreationControls";
import { CreationDisclosure } from "@/src/features/beacons/components/CreationDisclosure";
import { CreationPicker } from "@/src/features/beacons/components/CreationPicker";
import { eligibleDefaultTargets } from "@/src/features/profile/settings/beaconDefaults";
import { localDate } from "@/src/shared/domain";
import { useBeacon } from "@/src/shared/store";
import type { Audience } from "@/src/shared/types";
import { AudiencePicker, Button, Txt, useTheme } from "@/src/shared/ui";
import {
  planningTimeOnDay,
  planningTimeSummary,
  planningTimezone,
  planningZoneLabel,
} from "./creationTiming";

export function PlanningCreationRow({
  label,
  summary,
  actionLabel,
  icon,
  onPress,
}: {
  label: string;
  summary?: string;
  actionLabel?: string;
  icon: React.ReactNode;
  onPress?: () => void;
}) {
  const { styles } = useTheme();
  if (onPress) return (
    <CreationRow
      title={label}
      detail={summary}
      actionLabel={actionLabel}
      icon={icon}
      accessibilityLabel={[label, summary, actionLabel].filter(Boolean).join(" · ")}
      onPress={onPress}
    />
  );
  return (
    <View style={{ minHeight: 58, paddingVertical: 10, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10 }}>
      {icon}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={[styles.body, { fontWeight: "600", fontSize: 14 }]}>{label}</Text>
        {summary ? <Text style={[styles.muted, { fontSize: 12 }]}>{summary}</Text> : null}
      </View>
    </View>
  );
}

export function PlanningCreationOptions({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <CreationDisclosure
      title="More options"
      icon={<CreationRowIcon icon={SlidersHorizontal} />}
      open={open}
      onToggle={() => setOpen(!open)}
    >
      {children}
    </CreationDisclosure>
  );
}

export function PlanningAudienceField({
  value,
  id,
  fixedLabel,
  locked,
  onChange,
}: {
  value: Audience;
  id: string | null;
  fixedLabel?: string;
  locked?: boolean;
  onChange: (value: Audience, id: string | null) => void;
}) {
  const { data, userId } = useBeacon();
  const [open, setOpen] = useState(false);
  const selected =
    value === "friends"
      ? "Friends"
      : value === "private"
        ? "Only me"
        : eligibleDefaultTargets(data, userId ?? "", value).find(
            (group) => group.id === id,
          )?.name;
  return (
    <>
      <PlanningCreationRow
        label="Who can respond?"
        summary={fixedLabel ? `${selected ?? "Plan audience"} · ${fixedLabel}` : selected ?? "Choose an audience"}
        icon={<CreationRowIcon icon={Users} tone="success" />}
        onPress={fixedLabel || locked ? undefined : () => setOpen(true)}
      />
      <CreationPicker
        centered
        visible={open}
        title="Who can respond?"
        onClose={() => setOpen(false)}
        footer={<Button compact secondary title="Close" onPress={() => setOpen(false)} />}
      >
        {open && (
          <View style={{ gap: 10 }}>
            <Txt muted>
              Only this audience can see and respond.
            </Txt>
            <AudiencePicker
              inline
              value={value}
              id={id}
              onChange={(next, nextId) => {
                onChange(next, nextId);
                setOpen(false);
              }}
            />
          </View>
        )}
      </CreationPicker>
    </>
  );
}

export function PlanningDateField({
  label,
  value,
  seed,
  timezone,
  now,
  min,
  max,
  allowFlexible,
  onChange,
}: {
  label: string;
  value: string;
  seed?: string;
  timezone: string;
  now: number;
  min: number;
  max?: number;
  allowFlexible?: boolean;
  onChange: (value: string) => void;
}) {
  const { styles, semanticColors: colors, tokens } = useTheme();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [pending, setPending] = useState("");
  const [valid, setValid] = useState(true);
  // Presets resolve local wall times. Avoid that work while typing into a closed form.
  const zoneLabel = open ? planningZoneLabel(timezone, now) : "";
  const summary = React.useMemo(
    () => value ? planningTimeSummary(value, planningTimezone(timezone), now) : "Flexible",
    [now, timezone, value],
  );
  const allowed = (instant: string) =>
    Date.parse(instant) > min &&
    (max === undefined || Date.parse(instant) < max);
  const daysToSaturday = !open || !allowFlexible ? 0 :
    (13 -
      new Date(`${localDate(new Date(now), timezone)}T12:00:00Z`).getUTCDay()) %
    7;
  const presets = !open ? [] : [
    { label: "Tonight", value: planningTimeOnDay(now, 0, allowFlexible ? "18:00" : "23:59", timezone) },
    { label: "Tomorrow", value: planningTimeOnDay(now, 1, "18:00", timezone) },
    ...(allowFlexible && daysToSaturday >= 2
      ? [
          {
            label: "This weekend",
            value: planningTimeOnDay(now, daysToSaturday, "18:00", timezone),
          },
        ]
      : []),
    ...(!allowFlexible && max !== undefined
      ? [
          {
            label: "Before activity",
            value: new Date(max - 60 * 60000).toISOString(),
          },
        ]
      : []),
  ];
  function apply(next: string) {
    onChange(next);
    setOpen(false);
  }
  return (
    <>
      <PlanningCreationRow
        label={label}
        summary={summary}
        icon={
          <CreationRowIcon icon={allowFlexible ? CalendarDays : Clock3} tone={allowFlexible ? "accent" : "warning"} />
        }
        onPress={() => {
          setPending(
            value || seed || planningTimeOnDay(now, 1, "18:00", timezone),
          );
          setValid(true);
          setCustom(false);
          setOpen(true);
        }}
      />
      <CreationPicker
        centered
        visible={open}
        title={label}
        onClose={() => setOpen(false)}
        footer={<Button compact secondary title="Cancel" onPress={() => setOpen(false)} />}
      >
        {open && (
          <View style={{ gap: 12 }}>
            {!!zoneLabel && <Txt muted>{zoneLabel}</Txt>}
            <View>
              {[
                ...(allowFlexible ? [{ label: "Flexible", value: "" }] : []),
                ...presets.filter(preset => allowed(preset.value)),
              ].map(preset => {
                const selected = !custom && (value || "") === preset.value;
                return (
                  <Pressable key={preset.label} accessibilityRole="button" accessibilityLabel={preset.label}
                    accessibilityState={{ selected }} aria-pressed={selected}
                    onPress={() => apply(preset.value)}
                    style={({ pressed }) => ({
                      flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8,
                      minHeight: 48, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12,
                      backgroundColor: selected || pressed ? colors.surfaceSelected : undefined,
                      opacity: pressed ? 0.6 : 1,
                    })}>
                    <Text style={{ ...tokens.type.body, color: selected ? colors.accent : colors.textPrimary, fontWeight: selected ? "700" : "500", flexGrow: 1 }}>{preset.label}</Text>
                    {!!preset.value && <Text style={{ ...tokens.type.secondary, color: colors.textSecondary }}>
                      {new Date(preset.value).toLocaleTimeString([], {timeZone: timezone, hour: "numeric", minute: "2-digit"})}
                    </Text>}
                    {selected && <Check size={17} color={colors.accent} />}
                  </Pressable>
                );
              })}
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: custom }} aria-expanded={custom}
                accessibilityLabel="Custom date & time" onPress={() => setCustom(!custom)}
                style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, minHeight: 48 }}>
                <CalendarClock size={17} color={colors.accent} />
                <Text style={{ ...tokens.type.secondary, flex: 1, color: colors.accent, fontWeight: "600" }}>Custom date & time</Text>
                <ChevronRight size={16} color={colors.accent} style={{transform: [{ rotate: custom ? "90deg" : "0deg" }]}} />
              </Pressable>
            </View>
            {custom && (
              <>
                <DateField
                  label={label}
                  value={pending}
                  timezone={timezone}
                  showTimezone={false}
                  onChange={setPending}
                  onValidityChange={setValid}
                />
                {valid && !allowed(pending) && (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {allowFlexible
                      ? "Choose a time after responses close."
                      : max === undefined
                        ? "Choose a future deadline."
                        : "Choose a deadline before the activity and after now."}
                  </Text>
                )}
                <Button
                  title="Use this time"
                  disabled={!valid || !allowed(pending)}
                  onPress={() => apply(pending)}
                />
              </>
            )}
          </View>
        )}
      </CreationPicker>
    </>
  );
}
