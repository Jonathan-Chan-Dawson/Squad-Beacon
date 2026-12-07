import { planningSlotDateLabel, planningTimeSummary } from "./creationTiming";
import { CalendarClock, Radio } from "lucide-react-native";
import { Text, View } from "react-native";
import { useTheme } from "@/src/shared/ui";
import type { PlanningSlot } from "./types";

export function PingIntro({ time = false }: { time?: boolean }) {
  const { styles, colors, semanticColors } = useTheme();
  const Icon = time ? CalendarClock : Radio;
  return (
    <View
      style={{
        padding: 12,
        borderRadius: 18,
        backgroundColor: colors.lime,
        gap: 8,
      }}
    >
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 14,
            backgroundColor: semanticColors.surface,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={23} color={colors.green} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.h2}>
            {time ? "Find a time together" : "Put an idea out there"}
          </Text>
          <Text style={styles.muted}>
            {time
              ? "Offer a few times. See what works for everyone."
              : "See who’s interested in your next plan."}
          </Text>
        </View>
      </View>
      <Text style={styles.label}>
        {time
          ? "Sharing availability keeps the final commitment for later."
          : "Interested is not Going. You can create a Beacon when you’re ready."}
      </Text>
    </View>
  );
}

/** The date and time use the option's timezone, including daylight saving changes. */
export function TimeSlotHeading({ slot, now, showDate, showZone }: {
  slot: PlanningSlot;
  now: number;
  showDate: boolean;
  showZone: boolean;
}) {
  const { styles } = useTheme();
  return (
    <View style={{ gap: 2, minWidth: 0 }}>
      {showDate && <Text style={styles.muted}>
        {planningSlotDateLabel(slot)}
        {showZone ? ` · ${slot.timezone.replaceAll("_", " ")}` : ""}
      </Text>}
      <Text style={[styles.body, { fontWeight: "600" }]}>
        {planningTimeSummary(slot.starts_at, slot.timezone, now, slot.ends_at, false)}
      </Text>
    </View>
  );
}
