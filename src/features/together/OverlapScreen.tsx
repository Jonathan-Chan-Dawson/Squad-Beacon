import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarDays, Clock3, UserRoundPlus, X } from "lucide-react-native";
import { randomUUID } from "expo-crypto";
import { connectedPlanningEnabled } from "../planning/connected";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { Button, IconButton, Loading, Screen, useTheme } from "@/src/shared/ui";
import { activeAvailability } from "../beacons/availability";
import { TimedAvailabilitySheet } from "../beacons/components/feed/TimedAvailabilitySheet";
import { ProfileAvatar } from "../profile/ProfileAvatar";
import { overlap, trustedFriends, windows, type Window } from "./together";
import { AddFriends, FriendPicker } from "./FriendPicker";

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
  const { colors } = useTheme();
  const { data, act } = useBeacon();
  const now = useNow(15000);
  const friends = useMemo(() => trustedFriends(data, viewer), [data, viewer]);
  const hours = useMemo(() => windows(data, viewer, now), [data, viewer, now]);
  // Keep the same people selected even when a status expires.
  const [ids, setIds] = useState(() =>
    initial
      ? [initial]
      : friends
          .filter((f) => hours.has(f.id))
          .sort(
            (a, b) =>
              Number((hours.get(b.id)?.end ?? 0) >= now + 35 * 60000) -
              Number((hours.get(a.id)?.end ?? 0) >= now + 35 * 60000),
          )
          .slice(0, 2)
          .map((f) => f.id),
  );
  const [editing, setEditing] = useState(false);
  const [choosing, setChoosing] = useState(false);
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
  const options = shared
    ? [15, 30, 60, 90].filter((n) => n <= shared.minutes)
    : [];
  if (shared && !options.length) options.push(shared.minutes);
  const duration = options.includes(length) ? length : options[0];
  const muted = { fontSize: 14, lineHeight: 20, color: colors.muted };
  const ink = { fontSize: 16, color: colors.ink, fontWeight: "600" as const };
  const range = (when: number) =>
    clock.format(when) +
    (new Date(when).toDateString() !== new Date(now).toDateString()
      ? " tomorrow"
      : "");
  const available = friends
    .filter((f) => !ids.includes(f.id))
    .sort((a, b) => Number(hours.has(b.id)) - Number(hours.has(a.id)));
  const canAdd = ids.length < 5 && !!available.length;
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
        startsAt: new Date(shared.start).toISOString(),
        endsAt: new Date(shared.start + duration * 60000).toISOString(),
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
                fontSize: 24,
                letterSpacing: -0.6,
              }}
            >
              {shared
                ? range(shared.start) + " – " + range(shared.end)
                : !hours.has(viewer)
                  ? "When are you free?"
                  : !ids.length
                    ? "Choose a friend"
                    : "No shared time yet"}
            </Text>
            <Text style={muted}>
              {shared
                ? "Pick a length, then choose what to do."
                : !hours.has(viewer)
                  ? "Set your hours to see when you can meet."
                  : "Only hours your friends share appear here."}
            </Text>
          </View>
          <View style={{ gap: 12 }}>
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Text style={muted}>Now</Text>
              <Text style={muted}>{range(until)}</Text>
            </View>
            {people.map((p) => {
              const w = hours.get(p.id);
              const self = p.id === viewer;
              return (
                <View
                  key={p.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <ProfileAvatar profile={p} size={36} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "wrap",
                        justifyContent: "space-between",
                      }}
                    >
                      <Text style={ink}>{self ? "You" : p.name}</Text>
                      <Text style={muted}>
                        {w
                          ? w.indefinite
                            ? "Free now"
                            : "Until " + range(w.end)
                          : self && mineActive
                            ? mineActive.label
                            : "No free hours"}
                      </Text>
                    </View>
                    <View
                      style={{
                        height: 9,
                        borderRadius: 8,
                        backgroundColor: colors.surfaceRaised,
                        overflow: "hidden",
                      }}
                    >
                      {w && (
                        <View
                          style={{
                            position: "absolute",
                            height: 9,
                            borderRadius: 8,
                            left: ((100 * (w.start - now)) / (until - now) +
                              "%") as `${number}%`,
                            width: ((100 * (w.end - w.start)) / (until - now) +
                              "%") as `${number}%`,
                            backgroundColor: colors.accent,
                          }}
                        />
                      )}
                      {shared && (
                        <View
                          style={{
                            height: 9,
                            position: "absolute",
                            borderRadius: 8,
                            left: ((100 * (shared.start - now)) /
                              (until - now) +
                              "%") as `${number}%`,
                            width: ((100 * (shared.end - shared.start)) /
                              (until - now) +
                              "%") as `${number}%`,
                            backgroundColor: colors.secondary,
                          }}
                        />
                      )}
                    </View>
                  </View>
                  {self ? (
                    <IconButton label="Edit my hours" onPress={edit}>
                      <Clock3 size={18} color={colors.accent} />
                    </IconButton>
                  ) : (
                    <IconButton
                      label={"Remove " + p.name}
                      onPress={() => setIds(ids.filter((id) => id !== p.id))}
                    >
                      <X size={17} color={colors.muted} />
                    </IconButton>
                  )}
                </View>
              );
            })}
            {ids.some((id) => !friends.some((p) => p.id === id)) && (
              <Button
                title="Remove unavailable friends"
                secondary
                onPress={() =>
                  setIds(ids.filter((id) => friends.some((f) => f.id === id)))
                }
              />
            )}
            {canAdd && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setChoosing(true)}
                style={{
                  minHeight: 44,
                  alignItems: "center",
                  gap: 8,
                  flexDirection: "row",
                }}
              >
                <UserRoundPlus size={18} color={colors.accent} />
                <Text
                  style={{
                    color: colors.accent,
                    fontWeight: "600",
                    fontSize: 15,
                  }}
                >
                  Add a friend
                </Text>
              </Pressable>
            )}
          </View>
          {rows.some((w) => w.indefinite) && (
            <Text style={muted}>Open-ended hours show the next two hours.</Text>
          )}
          {shared && (
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 4,
                backgroundColor: colors.white,
                borderRadius: 16,
                padding: 4,
              }}
            >
              {options.map((n) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: duration === n }}
                  key={n}
                  onPress={() => setLength(n)}
                  style={{
                    flexGrow: 1,
                    minWidth: 66,
                    padding: 6,
                    minHeight: 44,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      duration === n ? colors.lime : "transparent",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      color: duration === n ? colors.ink : colors.muted,
                      fontWeight: "600",
                    }}
                  >
                    {n} min
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          {shared ? (
            <Button title={"Plan for " + range(shared.start)} onPress={plan} />
          ) : !hours.has(viewer) ? (
            <Button title="Set my hours" onPress={edit} />
          ) : null}
          {connectedPlanningEnabled(data) && (
            <Button
              title="Start a time poll"
              secondary
              onPress={() =>
                router.push({
                  pathname: "/planning/create",
                  params: { kind: "time", sessionId: randomUUID() },
                })
              }
            />
          )}
        </>
      )}
      {choosing && (
        <FriendPicker
          friends={available}
          status={(id) => {
            const w = hours.get(id);
            return w
              ? w.indefinite
                ? "Free now"
                : "Free until " + range(w.end)
              : undefined;
          }}
          selected={ids}
          onPick={(id) => {
            setIds([...ids, id]);
            setChoosing(false);
          }}
          onClose={() => setChoosing(false)}
        />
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
