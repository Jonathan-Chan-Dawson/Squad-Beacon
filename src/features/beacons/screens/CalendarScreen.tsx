import { RowChevron } from "@/src/shared/RowChevron";
import { DiscoveryBeaconCard } from "@/src/features/discovery/DiscoveryBeaconCard";
import { PlanChoice } from "@/src/features/plans/PlanPresentation";
import { ActivityFrame } from "@/src/features/activity/ActivityFrame";
import { useRoutineCalendar } from "../useRoutineCalendar";
import React, { useMemo, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  Globe,
  Plus,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Radio,
  Route,
  Repeat2,
} from "lucide-react-native";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { localDate } from "@/src/shared/domain";
import { addLocalDays, isLocalDate } from "@/src/features/plans/routines";
import { Action, Button, Sheet, Txt, useTheme } from "@/src/shared/ui";
import {
  calendarMonthDates,
  calendarScheduleStart,
  calendarTimezone,
  calendarWeekDates,
  selectCalendarItems,
  selectCalendarWeekItems,
  type CalendarItem,
} from "../calendarSelectors";

export default function CalendarScreen() {
  const { data, userId, loading, act } = useBeacon();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const { styles, semanticColors: colors, tokens } = useTheme();
  const now = useNow();
  const { width } = useWindowDimensions();
  const timezone = calendarTimezone(
    data,
    userId,
    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  const today = localDate(new Date(now), timezone);
  const [selectedDate, setSelectedDate] = useState(
    typeof date === "string" && isLocalDate(date) ? date : today,
  );
  const [month, setMonth] = useState(selectedDate.slice(0, 7));
  const [lastRouteDate, setLastRouteDate] = useState(date);
  if (lastRouteDate !== date) {
    setLastRouteDate(date);
    if (typeof date === "string" && isLocalDate(date)) {
      setSelectedDate(date);
      setMonth(date.slice(0, 7));
    }
  }
  const [monthOpen, setMonthOpen] = useState(true);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleError, setScheduleError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [projected, setProjected] = useState<CalendarItem | null>(null);
  const projectionRange = useMemo(() => {
    if (monthOpen) {
      const { first, last } = calendarMonthDates(month);
      return { startOn: first, endOn: last };
    }
    const dates = calendarWeekDates(selectedDate);
    return { startOn: dates[0], endOn: dates[6] };
  }, [monthOpen, month, selectedDate]);
  const routineCalendar = useRoutineCalendar(projectionRange);
  const items = useMemo(
    () =>
      monthOpen
        ? selectCalendarItems(
            data,
            userId,
            month,
            timezone,
            now,
            routineCalendar.rows,
          )
        : selectCalendarWeekItems(
            data,
            userId,
            selectedDate,
            timezone,
            now,
            routineCalendar.rows,
          ),
    [
      data,
      userId,
      month,
      timezone,
      now,
      monthOpen,
      selectedDate,
      routineCalendar.rows,
    ],
  );
  const monthDates = calendarMonthDates(month);
  const byDate = useMemo(() => {
    const days = new Map<string, CalendarItem[]>();
    for (const item of items) {
      const rows = days.get(item.date);
      if (rows) rows.push(item);
      else days.set(item.date, [item]);
    }
    return days;
  }, [items]);
  const agenda = byDate.get(selectedDate) ?? [];
  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
    [],
  );
  const heading = (value: string) =>
    dateLabel.format(new Date(value + "T12:00:00"));
  const selectDay = (value: string) => {
    setSelectedDate(value);
    setMonth(value.slice(0, 7));
    setScheduleOpen(false);
    setScheduleError("");
  };
  const changeMonth = (delta: number) => {
    if (!monthOpen) {
      selectDay(addLocalDays(selectedDate, delta * 7));
      return;
    }
    const value = new Date(`${month}-01T00:00:00Z`);
    value.setUTCMonth(value.getUTCMonth() + delta);
    const nextMonth = value.toISOString().slice(0, 7),
      range = calendarMonthDates(nextMonth);
    selectDay(
      `${nextMonth}-${String(Math.min(Number(selectedDate.slice(8)), range.days.length)).padStart(2, "0")}`,
    );
  };
  const openItem = (item: CalendarItem) => {
    if (item.kind === "routine") {
      setProjected(item);
      return;
    }
    if (item.activities?.length) {
      setExpanded(expanded === item.key ? null : item.key);
      return;
    }
    router.push(
      item.kind === "beacon"
        ? { pathname: "/activity/[id]", params: { id: item.id } }
        : { pathname: "/plan/[id]", params: { id: item.id } },
    );
  };
  const dotColors = {
    beacon: colors.accent,
    plan: colors.success,
    routine: tokens.categories.Creative.color,
  };
  const kinds = ["beacon", "plan", "routine"] as const;
  const renderDate = (value: string | null, index: number) => {
    if (!value) return <View key={index} style={{ flex: 1 }} />;
    const rows = byDate.get(value) ?? [];
    const selected = value === selectedDate;
    const current = value === today;
    const markers = kinds.filter((kind) =>
      rows.some((row) => row.kind === kind),
    );
    return (
      <Pressable
        key={value}
        accessibilityRole="button"
        accessibilityLabel={[
          heading(value),
          current && "today",
          rows.length +
            (rows.length === 1 ? " calendar item" : " calendar items"),
          ...markers,
        ]
          .filter(Boolean)
          .join(", ")}
        accessibilityState={{ selected }}
        aria-pressed={selected}
        onPress={() => selectDay(value)}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: 46,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            margin: 2,
            paddingTop: 5,
            paddingBottom: 11,
            borderRadius: 10,
            backgroundColor: selected
              ? colors.accent
              : rows.length
                ? colors.surfaceRaised
                : colors.surface,
            borderWidth: 1,
            borderColor: selected || current ? colors.accent : colors.border,
          }}
        >
          <Text
            style={{
              ...tokens.type.secondary,
              fontSize: 15,
              lineHeight: 20,
              fontVariant: ["tabular-nums"],
              color: selected
                ? colors.onAccent
                : current
                  ? colors.accent
                  : colors.textPrimary,
              fontWeight: selected || current ? "700" : "500",
            }}
          >
            {Number(value.slice(8))}
          </Text>
          <View style={{ position: "absolute", bottom: 5, flexDirection: "row", gap: 3 }}>
            {markers.map((kind) => (
              <View
                key={kind}
                style={{
                  width: kind === "plan" ? 8 : 5,
                  height: 5,
                  borderRadius: kind === "routine" ? 1 : 3,
                  backgroundColor: selected ? colors.onAccent : dotColors[kind],
                }}
              />
            ))}
          </View>
        </View>
      </Pressable>
    );
  };
  const visibleDates: (string | null)[] = monthOpen
    ? [
        ...Array.from({ length: monthDates.leading }, () => null),
        ...monthDates.days,
      ]
    : calendarWeekDates(selectedDate);
  return (
    <ActivityFrame
      title="Your Calendar"
      eyebrow="MAKE TIME TOGETHER"
      create={false}
    >
      <View style={{ gap: 4 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <Text
            accessibilityRole="header"
            style={[styles.h2, { flexGrow: 1, fontSize: width < 360 ? 17 : 20, lineHeight: 26 }]}
          >
            {new Date(month + "-01T12:00:00").toLocaleDateString([], {
              month: "long",
              year: "numeric",
            })}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginLeft: "auto",
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => selectDay(today)}
              style={({ pressed }) => ({
                minHeight: 44,
                paddingHorizontal: 6,
                justifyContent: "center",
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text
                style={{
                  ...tokens.type.secondary,
                  fontWeight: "700",
                  color: colors.accent,
                }}
              >
                Today
              </Text>
            </Pressable>
            {([-1, 1] as const).map((delta) => {
              const Arrow = delta < 0 ? ChevronLeft : ChevronRight;
              return (
                <Pressable
                  key={delta}
                  accessibilityRole="button"
                  accessibilityLabel={
                    (delta < 0 ? "Previous " : "Next ") +
                    (monthOpen ? "month" : "week")
                  }
                  onPress={() => changeMonth(delta)}
                  style={({ pressed }) => ({
                    width: 44,
                    height: 44,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: pressed
                      ? colors.surfaceRaised
                      : "transparent",
                    borderRadius: 12,
                  })}
                >
                  <Arrow size={21} color={colors.textPrimary} />
                </Pressable>
              );
            })}
          </View>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
          }}
        >
          <View
            accessibilityLabel="Calendar view"
            style={{
              flexDirection: "row",
              backgroundColor: colors.surfaceRaised,
              borderRadius: 12,
            }}
          >
            {(["Month", "Week"] as const).map((label) => {
              const selected = monthOpen === (label === "Month");
              return (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => setMonthOpen(label === "Month")}
                  style={{
                    minHeight: 44,
                    justifyContent: "center",
                    padding: 3,
                  }}
                >
                  <View
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      borderRadius: 9,
                      backgroundColor: selected ? colors.bg : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        ...tokens.type.secondary,
                        color: selected ? colors.accent : colors.textSecondary,
                        fontWeight: "600",
                      }}
                    >
                      {label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              maxWidth: "100%",
            }}
          >
            <Globe size={14} color={colors.textSecondary} />
            <Text
              accessibilityLabel={"Times shown in " + timezone}
              style={{
                ...tokens.type.caption,
                color: colors.textSecondary,
                flexShrink: 1,
              }}
            >
              {timezone.split("/").pop()?.replace(/_/g, " ")} time
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", marginTop: 8, marginBottom: 2 }}>
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <Text
              key={day}
              style={{
                flex: 1,
                textAlign: "center",
                color: colors.textSecondary,
                ...tokens.type.caption,
              }}
            >
              {day}
            </Text>
          ))}
        </View>
        <View>
          {Array.from(
            { length: Math.ceil(visibleDates.length / 7) },
            (_, week) => (
              <View key={week} style={{ flexDirection: "row" }}>
                {Array.from({ length: 7 }, (_, day) =>
                  renderDate(visibleDates[week * 7 + day] ?? null, day),
                )}
              </View>
            ),
          )}
        </View>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 16,
            paddingVertical: 8,
          }}
        >
          {kinds.map((kind) => (
            <View
              key={kind}
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              <View
                style={{
                  width: kind === "plan" ? 9 : 6,
                  height: 6,
                  borderRadius: kind === "routine" ? 1 : 3,
                  backgroundColor: dotColors[kind],
                }}
              />
              <Text
                style={{ ...tokens.type.caption, color: colors.textSecondary }}
              >
                {{ beacon: "Beacon", plan: "Plan", routine: "Routine" }[kind]}
              </Text>
            </View>
          ))}
        </View>
      </View>
      {routineCalendar.loading ? (
        <Txt muted>Loading Routine dates...</Txt>
      ) : null}
      {routineCalendar.error ? (
        <View>
          <Text accessibilityRole="alert" style={styles.error}>
            {routineCalendar.error}
          </Text>
          <Button
            compact
            secondary
            title="Retry Routine dates"
            onPress={routineCalendar.retry}
          />
        </View>
      ) : null}
      {routineCalendar.truncated ? (
        <Txt muted>
          Showing the first 500 Routine occurrences. Switch to week view for a
          smaller range.
        </Txt>
      ) : null}
      <View
        style={{
          gap: tokens.space.sm,
          paddingTop: 10,
          borderTopWidth: 1,
          borderColor: colors.border,
        }}
      >
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <Text accessibilityRole="header" style={[styles.h2, { flex: 1 }]}>
            {heading(selectedDate)}
          </Text>
          {selectedDate >= today ? (
            <Button
              compact
              title="Schedule"
              accessibilityLabel="+ Schedule"
              icon={<Plus size={16} color={colors.onAccent} />}
              onPress={() => {
                setScheduleError("");
                setScheduleOpen(true);
              }}
            />
          ) : null}
        </View>
        {!agenda.length && !routineCalendar.error ? (
          loading || routineCalendar.loading ? (
            <Txt muted>Loading your calendar…</Txt>
          ) : selectedDate < today ? (
            <Txt muted>No activity history on this day.</Txt>
          ) : (
            <Txt muted>Nothing scheduled yet. Pick a time to get together.</Txt>
          )
        ) : null}
        {agenda.map((item) => {
          const KindIcon =
            item.kind === "beacon"
              ? Radio
              : item.kind === "plan"
                ? Route
                : Repeat2;
          const time = item.startsAt
            ? new Date(item.startsAt).toLocaleTimeString([], {
                timeZone: timezone,
                hour: "numeric",
                minute: "2-digit",
              })
            : "";
          const isExpanded = expanded === item.key;
          const hasItinerary = !!item.activities?.length;
          if (item.kind === "beacon") {
            const activity = data.activities.find((row) => row.id === item.id);
            return (
              <DiscoveryBeaconCard
                key={item.key}
                density="mini"
                activityId={item.id}
                title={item.title}
                category={activity?.category ?? "Other"}
                mapIcon={activity?.map_icon}
                decorationEmoji={activity?.decoration_emoji}
                whenLabel={time}
                statusLabel={item.label}
                detailsLabel={[item.title, time, item.label]
                  .filter(Boolean)
                  .join(", ")}
                onDetails={() => openItem(item)}
              />
            );
          }
          return (
            <View key={item.key} style={{ gap: 4 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${time ? time + ", " : ""}${item.label}${hasItinerary ? `, ${item.activities!.length} Beacons` : ""}`}
                accessibilityState={
                  hasItinerary ? { expanded: isExpanded } : undefined
                }
                onPress={() => openItem(item)}
                style={{
                  minHeight: 64,
                  padding: 12,
                  borderRadius: tokens.radius.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderStyle: item.tentative ? "dashed" : "solid",
                  backgroundColor: item.tentative ? colors.bg : colors.surface,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.surfaceRaised,
                  }}
                >
                  <KindIcon size={17} color={dotColors[item.kind]} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <Text
                    style={{
                      color: colors.textPrimary,
                      ...tokens.type.secondary,
                      fontWeight: "700",
                    }}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={{
                      color: colors.textSecondary,
                      ...tokens.type.caption,
                    }}
                  >
                    {time ? `${time} · ` : ""}
                    {item.label}
                  </Text>
                  {hasItinerary && (
                    <Text
                      style={{ color: colors.accent, ...tokens.type.caption }}
                    >
                      {item.activities!.length} Beacons ·{" "}
                      {isExpanded ? "Hide itinerary" : "View itinerary"}
                    </Text>
                  )}
                </View>
                {isExpanded && hasItinerary ? (
                  <ChevronDown size={17} color={colors.textSecondary} />
                ) : (
                  <RowChevron color={colors.textSecondary} />
                )}
              </Pressable>
              {isExpanded && item.activities && (
                <View
                  testID="calendar-itinerary"
                  style={{
                    marginLeft: 16,
                    paddingLeft: 12,
                    borderLeftWidth: 2,
                    borderLeftColor: colors.border,
                    gap: 2,
                  }}
                >
                  {item.activities.map((activity) => (
                    <DiscoveryBeaconCard
                      key={activity.id}
                      activityId={activity.id}
                      density="mini"
                      title={activity.title}
                      category={
                        data.activities.find((row) => row.id === activity.id)
                          ?.category ?? "Other"
                      }
                      whenLabel={new Date(activity.startsAt).toLocaleTimeString(
                        [],
                        {
                          timeZone: timezone,
                          hour: "numeric",
                          minute: "2-digit",
                        },
                      )}
                      detailsLabel={`Open Beacon: ${activity.title}`}
                      onDetails={() =>
                        router.push({
                          pathname: "/activity/[id]",
                          params: { id: activity.id },
                        })
                      }
                    />
                  ))}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open Plan"
                    onPress={() =>
                      router.push({
                        pathname: "/plan/[id]",
                        params: { id: item.id },
                      })
                    }
                    style={{
                      minHeight: 44,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Route size={15} color={colors.accent} />
                    <Text
                      style={{
                        color: colors.accent,
                        ...tokens.type.caption,
                        fontWeight: "700",
                      }}
                    >
                      Open Plan
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
      </View>
      <View
        style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 6 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Routines"
          onPress={() => router.push("/routines")}
          style={({ pressed }) => ({
            flexDirection: "row",
            gap: 10,
            alignItems: "center",
            minHeight: 48,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Repeat2 size={18} color={dotColors.routine} />
          <Text
            style={{
              ...tokens.type.secondary,
              color: colors.textPrimary,
              fontWeight: "600",
              flex: 1,
            }}
          >
            Routines
          </Text>
          <RowChevron color={colors.textSecondary} />
        </Pressable>
        {data.plan_routines.some((r) => r.premium_pause_reason) && (
          <Txt muted>
            Multi-Beacon repeats paused for BEACON+. Existing dates stay on your
            calendar.
          </Txt>
        )}
        <Text style={{ ...tokens.type.caption, color: colors.textSecondary }}>
          Routine dates use each Routine’s timezone.
        </Text>
      </View>
      <Sheet
        title={projected?.title ?? "Projected repeat"}
        visible={!!projected}
        onClose={() => setProjected(null)}
      >
        <Txt>{projected?.date} · Projected repeat</Txt>
        <Txt muted>
          This is a preview. Its Beacons and attendance do not exist yet.
        </Txt>
        <Button
          title="Future repeats"
          onPress={() => {
            const item = projected;
            setProjected(null);
            if (item)
              router.push({
                pathname: "/routines",
                params: { planId: item.id },
              });
          }}
        />
        {projected &&
          data.plan_routines.some(
            (r) =>
              r.id === projected.routineId &&
              r.next_occurrence_on === projected.date,
          ) && (
            <Action
              secondary
              title="Skip this next repeat"
              run={async () => {
                await act("skip_routine_next", {
                  id: projected.routineId,
                  expected_occurrence_on: projected.date,
                });
                setProjected(null);
              }}
            />
          )}
      </Sheet>
      <Sheet
        title={`Schedule · ${heading(selectedDate)}`}
        visible={scheduleOpen && selectedDate >= today}
        onClose={() => setScheduleOpen(false)}
      >
        {scheduleError ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {scheduleError}
          </Text>
        ) : null}
        <PlanChoice
          title="Beacon"
          icon={Radio}
          detail="One scheduled activity"
          onPress={() => {
            setScheduleError("");
            try {
              const startsAt = calendarScheduleStart(
                selectedDate,
                Date.now(),
                timezone,
              );
              setScheduleOpen(false);
              router.push({
                pathname: "/create",
                params: { startsAt, timezone },
              });
            } catch (failure) {
              setScheduleError(
                failure instanceof Error
                  ? failure.message
                  : "Choose another date.",
              );
            }
          }}
        />
        <PlanChoice
          title="Plan"
          icon={Route}
          detail="Start a tentative itinerary"
          onPress={() => {
            setScheduleOpen(false);
            router.push({
              pathname: "/plans",
              params: { create: "yes", startDate: selectedDate, timezone },
            });
          }}
        />
        <PlanChoice
          title="Routine"
          icon={Repeat2}
          detail="Make time for a regular favorite"
          onPress={() => {
            setScheduleOpen(false);
            router.push({
              pathname: "/plans",
              params: {
                create: "yes",
                routine: "yes",
                startDate: selectedDate,
                timezone,
              },
            });
          }}
        />
      </Sheet>
    </ActivityFrame>
  );
}
