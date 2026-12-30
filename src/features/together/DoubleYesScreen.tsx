import React, { useCallback, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  ArrowRight,
  Coffee,
  Footprints,
  Film,
  Heart,
  LockKeyhole,
  Users,
  RefreshCw,
} from "lucide-react-native";
import { useBeacon } from "@/src/shared/store";
import { supabase } from "@/src/shared/supabase";
import { Button, IconButton, Screen, useTheme } from "@/src/shared/ui";
import { ProfileAvatar } from "../profile/ProfileAvatar";
import { ideas, trustedFriends, type Idea, type PickRow } from "./together";
import { AddFriends, FriendPicker } from "./FriendPicker";

const icons = { coffee: Coffee, walk: Footprints, movie: Film };
export default function DoubleYesScreen() {
  const { userId, viewerEpoch } = useBeacon();
  const { friendId } = useLocalSearchParams<{ friendId?: string }>();
  return userId ? (
    <Picks
      key={userId + ":" + viewerEpoch + ":" + friendId}
      viewer={userId}
      initial={friendId}
    />
  ) : null;
}

function Picks({ viewer, initial }: { viewer: string; initial?: string }) {
  const { colors } = useTheme();
  const { data, demo, act, getViewerEpoch, viewerEpoch } = useBeacon();
  const friends = React.useMemo(
    () => trustedFriends(data, viewer),
    [data, viewer],
  );
  const [id, setId] = useState(initial);
  const [idea, setIdea] = useState<Idea>("coffee");
  const [choosing, setChoosing] = useState(false);
  const [rows, setRows] = useState<PickRow[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(!demo);
  const pending = useRef(false);
  const version = useRef(0);
  const load = useCallback(
    async (change?: { friend: string; idea: Idea; want: boolean }) => {
      if (pending.current || getViewerEpoch() !== viewerEpoch) return;
      const operation = ++version.current;
      const current = () =>
        getViewerEpoch() === viewerEpoch && operation === version.current;
      pending.current = true;
      setBusy(true);
      setError("");
      try {
        if (demo) {
          if (change) await act("double_yes", change);
        } else {
          if (!supabase) throw new Error();
          const response = await supabase.rpc("double_yes", {
            p_viewer: viewer,
            ...(change
              ? {
                  p_friend: change.friend,
                  p_idea: change.idea,
                  p_want: change.want,
                }
              : {}),
          });
          if (response.error || !Array.isArray(response.data))
            throw new Error();
          if (current()) setRows(response.data);
        }
      } catch {
        if (current()) {
          setError("Couldn’t check your picks. Refresh to try again.");
          setRows([]);
        }
      } finally {
        if (current()) {
          pending.current = false;
          setBusy(false);
        }
      }
    },
    [viewer, act, demo, getViewerEpoch, viewerEpoch],
  );
  useFocusEffect(
    useCallback(() => {
      if (!demo) void load();
      return () => {
        version.current++;
        pending.current = false;
      };
    }, [demo, load]),
  );
  const byId = React.useMemo(
    () => new Map(friends.map((f) => [f.id, f])),
    [friends],
  );
  const friend = id ? byId.get(id) : friends[0];
  const me = data.profiles.find((f) => f.id === viewer);
  const entries = (demo ? (data.demo_picks ?? []) : rows).filter((r) =>
    byId.has(r.friend_id),
  );
  const picked = entries.find(
    (p) => p.friend_id === friend?.id && p.idea === idea,
  );
  const matched = picked?.matched;
  const Icon = matched ? Heart : icons[idea];
  const next =
    friends[
      (friends.findIndex((f) => f.id === friend?.id) + 1) % friends.length
    ];
  const select = (person: string, activity: Idea = "coffee") => {
    setId(person);
    setIdea(activity);
    setChoosing(false);
  };
  const label = { color: colors.muted, fontSize: 15, lineHeight: 21 };
  return (
    <Screen
      title="Double Yes"
      eyebrow=""
      compactHeader
      iconOnlyBack
      compactTitleStart
      headerAction={
        <View style={{ flexDirection: "row" }}>
          {!demo && (
            <IconButton label="Refresh picks" onPress={() => void load()}>
              <RefreshCw color={colors.accent} size={19} />
            </IconButton>
          )}
          {!!friends.length && (
            <IconButton label="Choose friend" onPress={() => setChoosing(true)}>
              <Users color={colors.accent} size={21} />
            </IconButton>
          )}
        </View>
      }
    >
      {!friends.length ? (
        <AddFriends />
      ) : !friend ? (
        <Button
          title="Choose another friend"
          onPress={() => setChoosing(true)}
        />
      ) : (
        <>
          <View style={{ alignItems: "center", gap: 8, paddingTop: 20 }}>
            <Text
              accessibilityLiveRegion="polite"
              style={{
                color: colors.ink,
                fontSize: 24,
                fontWeight: "700",
                letterSpacing: -0.6,
                textAlign: "center",
              }}
            >
              {matched
                ? "You both said yes!"
                : ideas[idea] + " with " + friend.name + "?"}
            </Text>
            <Text style={[label, { textAlign: "center" }]}>
              {matched
                ? ideas[idea] + " with " + friend.name
                : picked
                  ? "Your pick is private until they say yes too."
                  : "Only revealed if you both pick the same idea."}
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              paddingVertical: 25,
            }}
          >
            {[me, friend].map((p, i) => (
              <React.Fragment key={i}>
                {i === 1 && (
                  <View
                    style={{
                      borderRadius: 22,
                      width: 42,
                      height: 42,
                      backgroundColor: matched
                        ? colors.secondaryContainer
                        : colors.lime,
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <Icon
                      color={matched ? colors.secondary : colors.accent}
                      size={21}
                    />
                  </View>
                )}
                <View
                  style={{
                    padding: 11,
                    borderRadius: 60,
                    borderColor: colors.line,
                    borderWidth: 1,
                  }}
                >
                  <View
                    style={{
                      borderColor: matched ? colors.secondary : colors.accent,
                      borderWidth: 1,
                      borderRadius: 50,
                      padding: 7,
                    }}
                  >
                    <ProfileAvatar profile={p} size={66} />
                  </View>
                </View>
              </React.Fragment>
            ))}
          </View>
          <View
            style={{
              flexDirection: "row",
              backgroundColor: colors.white,
              padding: 4,
              borderRadius: 16,
              flexWrap: "wrap",
            }}
          >
            {(Object.keys(ideas) as Idea[]).map((k) => {
              const Symbol = icons[k];
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityState={{ selected: k === idea }}
                  onPress={() => setIdea(k)}
                  style={{
                    minWidth: 80,
                    flexGrow: 1,
                    gap: 6,
                    alignItems: "center",
                    padding: 10,
                    borderRadius: 12,
                    backgroundColor: k === idea ? colors.lime : "transparent",
                  }}
                >
                  <Symbol
                    color={idea === k ? colors.accent : colors.muted}
                    size={19}
                  />
                  <Text
                    style={{
                      fontWeight: "600",
                      color: k === idea ? colors.ink : colors.muted,
                      fontSize: 14,
                    }}
                  >
                    {ideas[k]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            {friends.length > 1 && (
              <Pressable
                accessibilityRole="button"
                onPress={() => select(next.id)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  minHeight: 44,
                }}
              >
                <Text style={{ color: colors.accent, fontWeight: "600" }}>
                  Next friend
                </Text>
                <ArrowRight color={colors.accent} size={16} />
              </Pressable>
            )}
            {picked ? (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                style={{ minHeight: 44, justifyContent: "center" }}
                onPress={() =>
                  void load({ friend: friend.id, idea, want: false })
                }
              >
                <Text style={{ color: colors.red, fontWeight: "600" }}>
                  Undo pick
                </Text>
              </Pressable>
            ) : (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <LockKeyhole size={15} color={colors.muted} />
                <Text style={label}>Private</Text>
              </View>
            )}
          </View>
          {error ? (
            <>
              <Text accessibilityRole="alert" style={label}>
                {error}
              </Text>
              <Button title="Refresh" onPress={() => void load()} />
            </>
          ) : matched ? (
            <Button
              disabled={busy}
              title="Plan together"
              onPress={() =>
                router.push({
                  pathname: "/create",
                  params: {
                    editor: "yes",
                    inviteeIds: JSON.stringify([friend.id]),
                    prefillTitle: ideas[idea] + " with " + friend.name,
                  },
                })
              }
            />
          ) : picked ? (
            <Button
              title="Find a time"
              secondary
              onPress={() =>
                router.push({
                  pathname: "/overlap",
                  params: { friendId: friend.id },
                })
              }
            />
          ) : (
            <Button
              title="I’d go"
              loading={busy}
              icon={<Heart size={19} color={colors.onAccent} />}
              onPress={() => void load({ friend: friend.id, idea, want: true })}
            />
          )}
          {entries.length > 0 && (
            <View style={{ gap: 4, marginTop: 10 }}>
              <Text
                style={{ fontSize: 17, fontWeight: "700", color: colors.ink }}
              >
                Your picks
              </Text>
              {entries.map((p) => (
                <Pressable
                  key={p.friend_id + p.idea}
                  accessibilityRole="button"
                  onPress={() => select(p.friend_id, p.idea)}
                  style={{
                    flexDirection: "row",
                    gap: 8,
                    minHeight: 50,
                    alignItems: "center",
                    borderBottomWidth: 1,
                    borderColor: colors.line,
                  }}
                >
                  <Text style={{ flex: 1, color: colors.ink, fontSize: 15 }}>
                    {ideas[p.idea]} · {byId.get(p.friend_id)?.name}
                  </Text>
                  <Text
                    style={{
                      color: p.matched ? colors.secondary : colors.muted,
                      fontWeight: "600",
                    }}
                  >
                    {p.matched ? "Both said yes" : "Private"}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}
      {choosing && (
        <FriendPicker
          friends={friends}
          selected={friend ? [friend.id] : []}
          onPick={(id) => select(id)}
          onClose={() => setChoosing(false)}
        />
      )}
    </Screen>
  );
}
