import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  CalendarPlus,
  ChartNoAxesColumn,
  ArrowDownAZ,
  CalendarDays,
  Clock3,
  Check,
  Plus,
  X,
} from "lucide-react-native";
import { randomUUID } from "expo-crypto";
import { connectedPlanningEnabled } from "../planning/connected";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import {
  Button,
  Field,
  IconButton,
  Loading,
  Screen,
  useTheme,
} from "@/src/shared/ui";
import { activeAvailability } from "../beacons/availability";
import { TimedAvailabilitySheet } from "../beacons/components/feed/TimedAvailabilitySheet";
import { ProfileAvatar } from "../profile/ProfileAvatar";
import { Chip } from "@/src/shared/design-system";
import {
  filterOverlapFriends,
  type OverlapFilter,
  overlapLimit,
  overlap,
  trustedFriends,
  windows,
  type Window,
} from "./together";
import { AddFriends } from "./FriendPicker";

const clock = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
export default function OverlapScreen() {
  const { userId, viewerEpoch, data, loading } = useBeacon();
  const { friendId } = useLocalSearchParams<{ friendId?: string }>();
  // Compare initializes its selected friends once, from the authorized snapshot.
  if (loading || (userId && data.viewer_id !== userId)) return <Loading />;
  return userId ? (
    <Compare
      key={userId + ":" + viewerEpoch + ":" + friendId}
      viewer={userId}
      initial={friendId}
    />
  ) : null;
}

function Compare({ viewer, initial }: { viewer: string; initial?: string }) {
  const { colors, semanticColors: c } = useTheme();
  const { data, act } = useBeacon();
  const now = useNow(15000);
  const friends = useMemo(() => trustedFriends(data, viewer), [data, viewer]);
  const hours = useMemo(() => windows(data, viewer, now), [data, viewer, now]);
  // Keep the same people selected even when a status expires.
  const [ids, setIds] = useState(() =>
    initial && friends.some((f) => f.id === initial) ? [initial] : [],
  );
  const [query, setQuery] = useState("");
  const [alphabetical, setAlphabetical] = useState(false);
  const [limit, setLimit] = useState(20);
  const [filter, setFilter] = useState<OverlapFilter>("friends");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [length, setLength] = useState(30);
  const mine = data.presence?.find((p) => p.owner_id === viewer);
  const me = data.profiles.find((f) => f.id === viewer);
  const people = [
    me,
    ...ids.map((id) => friends.find((f) => f.id === id)),
  ].filter((p) => !!p);
  const rows = people
    .map((p) => hours.get(p.id))
    .filter((w): w is Window => !!w);
  const shared = rows.length === ids.length + 1 ? overlap(rows, now) : null;
  const until = Math.max(now + 3600000, ...rows.map((w) => w.end));

  const [picked, setPicked] = useState<number>();
  const step = Math.ceil((until - now) / 3600000) * 900000;
  const base = Math.floor(now / step) * step;
  const count = Math.ceil((until - base) / step);
  const pct = (ms: number) =>
    ((100 * ms) / (count * step) + "%") as `${number}%`;
  const pos = (ms: number) => pct(ms - base);
  const ticks = Array.from({ length: count + 1 }, (_, i) => base + i * step);
  const tickClock = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const options = shared
    ? [15, 30, 45, 60, 90, 120].filter((n) => n <= shared.minutes)
    : [];
  if (shared && !options.length) options.push(shared.minutes);
  const duration = options.includes(length) ? length : options[0];

  const latest = shared
    ? Math.floor((shared.end - duration * 60000) / 300000) * 300000
    : 0;
  const starts = shared
    ? Array.from(
        new Set([
          shared.start,
          Math.round((shared.start + latest) / 600000) * 300000,
          latest,
        ]),
      )
    : [];
  const start = picked && starts.includes(picked) ? picked : starts[0];
  const muted = { fontSize: 14, lineHeight: 20, color: colors.muted };
  const ink = { fontSize: 16, color: colors.ink, fontWeight: "600" as const };
  const range = (when: number) =>
    clock.format(when) +
    (new Date(when).toDateString() !== new Date(now).toDateString()
      ? " tomorrow"
      : "");
  const filters: { id: OverlapFilter; label: string }[] = [
    { id: "friends", label: "All friends" },
    { id: "free", label: "Free now" },
    { id: "favorites", label: "Favorites" },
    ...data.lists
      .filter((list) => list.owner_id === viewer)
      .map((list) => ({ id: `custom:${list.id}` as const, label: list.name })),
  ];
  const matches = useMemo(() => {
    const people = filterOverlapFriends(
      data,
      viewer,
      friends,
      hours,
      now,
      filter,
      query,
    );
    return alphabetical
      ? people.sort((a, b) => a.name.localeCompare(b.name))
      : people;
  }, [data, viewer, friends, hours, now, filter, query, alphabetical]);
  const availability = (w?: Window) =>
    !w
      ? "No free time shared"
      : w.start > now
        ? "Free from " +
          range(w.start) +
          (w.indefinite ? "" : " to " + range(w.end))
        : w.indefinite
          ? "Free now"
          : "Free until " + range(w.end);
  const mineActive = activeAvailability(mine, now);
  const edit = () => {
    setError("");
    setEditing(true);
  };
  function plan() {
    if (!shared || !duration) return;
    router.push({
      pathname: "/create",
      params: {
        editor: "yes",
        prefillTitle: "Hangout",
        inviteeIds: JSON.stringify(ids),
        startsAt: new Date(start).toISOString(),
        endsAt: new Date(start + duration * 60000).toISOString(),
      },
    });
  }
  return (
    <Screen
      title="Overlap"
      eyebrow=""
      compactHeader
      iconOnlyBack
      compactTitleStart
      headerAction={
        <IconButton
          label="My calendar"
          onPress={() => router.push("/calendar")}
        >
          <CalendarDays color={colors.accent} size={20} />
        </IconButton>
      }
    >
      {!friends.length ? (
        <AddFriends />
      ) : (
        <>
          <View style={{ paddingTop: 12, gap: 6 }}>
            <Text
              style={{
                color: colors.secondary,
                fontWeight: "700",
                fontSize: 13,
              }}
            >
              {shared ? "FREE TOGETHER" : "COMPARE FREE TIME"}
            </Text>
            <Text
              accessibilityLiveRegion="polite"
              style={{
                color: colors.ink,
                fontWeight: "700",
                fontSize: 22,
                letterSpacing: -0.6,
              }}
            >
              {shared
                ? range(start) + " – " + range(start + duration * 60000)
                : !hours.has(viewer)
                  ? "When are you free?"
                  : !ids.length
                    ? "Choose a friend"
                    : "No shared time yet"}
            </Text>
            <Text style={muted}>
              {shared
                ? "Everyone is free until " + range(shared.end)
                : !hours.has(viewer)
                  ? "Set your hours to see when you can meet."
                  : "Only hours your friends share appear here."}
            </Text>
          </View>

          <View
            testID="overlap-timeline"
            style={{
              borderRadius: 16,
              backgroundColor: c.surface,
              padding: 10,
              paddingTop: 13,
            }}
          >
            <View style={{ marginLeft: 38, marginRight: 16 }}>
              <View style={{ height: 23 }}>
                {ticks.map((t) => (
                  <Text
                    key={t}
                    style={{
                      position: "absolute",
                      left: pos(t),
                      marginLeft: -20,
                      width: 40,
                      textAlign: "center",
                      color: colors.muted,
                      fontSize: 11,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {tickClock.format(t)}
                  </Text>
                ))}
              </View>
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: 21,
                  bottom: 0,
                  left: 0,
                  right: 0,
                }}
              >
                {ticks.map((t) => (
                  <View
                    key={t}
                    style={{
                      position: "absolute",
                      left: pos(t),
                      height: "100%",
                      width: 1,
                      backgroundColor: colors.line,
                      opacity: 0.55,
                    }}
                  />
                ))}
                {shared && (
                  <View
                    testID="chosen-slot"
                    style={{
                      position: "absolute",
                      left: pos(start),
                      width: pct(duration * 60000),
                      height: "100%",
                      backgroundColor: colors.secondary,
                      opacity: 0.14,
                      borderRadius: 5,
                    }}
                  />
                )}
                <View
                  style={{
                    position: "absolute",
                    left: pos(now),
                    width: 1,
                    height: "100%",
                    backgroundColor: colors.accent,
                    opacity: 0.55,
                  }}
                />
              </View>
              {people.map((p) => {
                const w = hours.get(p.id),
                  self = p.id === viewer;
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    accessibilityLabel={
                      self ? "Edit my hours" : "Remove " + p.name
                    }
                    accessibilityHint={availability(w)}
                    onPress={
                      self
                        ? edit
                        : () => setIds(ids.filter((id) => id !== p.id))
                    }
                    style={({ pressed }) => ({
                      marginLeft: -38,
                      marginRight: -16,
                      paddingRight: 16,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      minHeight: 56,
                      opacity: pressed ? 0.6 : 1,
                    })}
                  >
                    <ProfileAvatar profile={p} size={30} />
                    <View style={{ flex: 1, gap: 6 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          style={{
                            flex: 1,
                            color: colors.ink,
                            fontSize: 13,
                            fontWeight: "700",
                          }}
                        >
                          {self ? "You" : p.name}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            maxWidth: "54%",
                            color: colors.muted,
                            fontSize: 11,
                          }}
                        >
                          {w
                            ? w.indefinite
                              ? "Free now"
                              : "Until " + range(w.end)
                            : self && mineActive
                              ? mineActive.label
                              : "No hours"}
                        </Text>
                        {self ? (
                          <Clock3 size={14} color={colors.accent} />
                        ) : (
                          <X size={14} color={colors.muted} />
                        )}
                      </View>
                      <View
                        style={{
                          height: 7,
                          borderRadius: 4,
                          backgroundColor: colors.line,
                        }}
                      >
                        {w && (
                          <View
                            style={{
                              position: "absolute",
                              height: 7,
                              left: pos(w.start),
                              width: pct(w.end - w.start),
                              backgroundColor: colors.accent,
                              borderRadius: 4,
                            }}
                          />
                        )}
                        {shared && (
                          <View
                            style={{
                              position: "absolute",
                              height: 9,
                              top: -1,
                              left: pos(start),
                              width: pct(duration * 60000),
                              backgroundColor: colors.secondary,
                              borderRadius: 5,
                            }}
                          />
                        )}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {ids.some((id) => !friends.some((p) => p.id === id)) && (
              <Button
                title="Remove unavailable friends"
                secondary
                onPress={() =>
                  setIds(ids.filter((id) => friends.some((f) => f.id === id)))
                }
              />
            )}
          </View>
          {rows.some((w) => w.indefinite) && (
            <Text style={muted}>Open-ended hours show the next two hours.</Text>
          )}

          {shared && (
            <View style={{ gap: 4 }}>
              {[
                {
                  label: "Duration",
                  values: options,
                  selected: duration,
                  choose: setLength,
                  format: (n: number) => n + " min",
                },
                {
                  label: "Start",
                  values: starts,
                  selected: start,
                  choose: setPicked,
                  format: range,
                },
              ].map(
                (group) =>
                  group.values.length > 1 && (
                    <View key={group.label} style={{ gap: 2 }}>
                      <Text
                        style={{
                          color: colors.muted,
                          fontSize: 12,
                          fontWeight: "600",
                        }}
                      >
                        {group.label}
                      </Text>
                      <View
                        accessibilityRole="radiogroup"
                        accessibilityLabel={group.label}
                        style={{
                          flexDirection: "row",
                          gap: 4,
                          flexWrap: "wrap",
                        }}
                      >
                        {group.values.map((n) => (
                          <Pressable
                            key={n}
                            accessibilityRole="radio"
                            accessibilityState={{
                              checked: group.selected === n,
                            }}
                            aria-checked={group.selected === n}
                            onPress={() => group.choose(n)}
                            style={{
                              flexGrow: 1,
                              minWidth: group.label === "Start" ? 82 : 59,
                              minHeight: 44,
                              justifyContent: "center",
                            }}
                          >
                            <Text
                              style={{
                                backgroundColor:
                                  n === group.selected
                                    ? c.surfaceSelected
                                    : c.surface,
                                color:
                                  n === group.selected
                                    ? colors.accent
                                    : colors.muted,
                                fontWeight: "600",
                                textAlign: "center",
                                paddingVertical: 8,
                                borderRadius: 9,
                                fontSize: 13,
                              }}
                            >
                              {group.format(n)}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ),
              )}
            </View>
          )}
          {shared ? (
            <Button
              compact
              icon={<CalendarPlus size={17} color={c.onAccent} />}
              title={"Plan for " + range(start)}
              onPress={plan}
            />
          ) : !hours.has(viewer) ? (
            <Button
              compact
              icon={<Clock3 size={17} color={c.onAccent} />}
              title="Set my hours"
              onPress={edit}
            />
          ) : null}
          {connectedPlanningEnabled(data) && (
            <View style={{ gap: 6 }}>
              <Button
                title="Start a time poll"
                secondary
                compact
                icon={<ChartNoAxesColumn size={16} color={colors.accent} />}
                onPress={() =>
                  router.push({
                    pathname: "/planning/create",
                    params: {
                      kind: "time",
                      planAudience: "private",
                      sessionId: randomUUID(),
                    },
                  })
                }
              />
              <Text style={muted}>
                Choose who gets the poll on the next screen.
              </Text>
            </View>
          )}
          <View style={{ gap: 8 }}>
            <View
              style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
            >
              <Text accessibilityRole="header" style={[ink, { flex: 1 }]}>
                Friends · {ids.length} of {overlapLimit} selected
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  alphabetical ? "Sort by availability" : "Sort by name"
                }
                onPress={() => {
                  setAlphabetical(!alphabetical);
                  setLimit(20);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                  minHeight: 44,
                }}
              >
                <ArrowDownAZ size={16} color={colors.accent} />
                <Text style={{ color: colors.accent }}>
                  {alphabetical ? "Name" : "Free first"}
                </Text>
              </Pressable>
            </View>
            <Field
              label="Search friends"
              placeholder="Name or @username"
              value={query}
              onChangeText={(value) => {
                setQuery(value);
                setLimit(20);
              }}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 6 }}
            >
              {filters.map(({ id, label }) => (
                <Chip
                  key={id}
                  label={label}
                  selected={filter === id}
                  accessibilityState={{ selected: filter === id }}
                  onPress={() => {
                    setFilter(id);
                    setLimit(20);
                  }}
                />
              ))}
            </ScrollView>
            {ids.length >= overlapLimit && (
              <Text style={muted}>Remove a friend to select someone else.</Text>
            )}
            {!matches.length && (
              <Text style={muted}>
                No friends match. Try another filter or search.
              </Text>
            )}
            {matches.slice(0, limit).map((p) => {
              const checked = ids.includes(p.id);
              const disabled = !checked && ids.length >= overlapLimit;
              const status = availability(hours.get(p.id));
              return (
                <Pressable
                  key={p.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={
                    p.name + " @" + p.username + ", " + status
                  }
                  accessibilityState={{ checked, disabled }}
                  aria-checked={checked}
                  disabled={disabled}
                  onPress={() =>
                    setIds((prev) =>
                      prev.includes(p.id)
                        ? prev.filter((id) => id !== p.id)
                        : prev.length < overlapLimit
                          ? [...prev, p.id]
                          : prev,
                    )
                  }
                  style={{
                    flexDirection: "row",
                    gap: 10,
                    alignItems: "center",
                    minHeight: 54,
                    opacity: disabled ? 0.6 : 1,
                  }}
                >
                  <ProfileAvatar profile={p} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={ink}>
                      {p.name} <Text style={muted}>@{p.username}</Text>
                    </Text>
                    <Text style={muted}>{status}</Text>
                  </View>
                  {checked ? (
                    <Check size={21} color={colors.accent} />
                  ) : (
                    <Plus size={20} color={colors.muted} />
                  )}
                </Pressable>
              );
            })}
            {matches.length > limit && (
              <Button
                secondary
                title={`Show more friends · ${matches.length - limit} left`}
                onPress={() => setLimit(limit + 20)}
              />
            )}
          </View>
        </>
      )}
      {editing && (
        <TimedAvailabilitySheet
          visible
          current={mineActive}
          presence={mine}
          busy={busy}
          error={error}
          now={now}
          onClose={() => setEditing(false)}
          onApply={async (payload) => {
            if (busy) return;
            setBusy(true);
            setError("");
            try {
              await act("update_presence", payload);
              setEditing(false);
            } catch {
              setError("Couldn’t update your hours. Try again.");
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </Screen>
  );
}
