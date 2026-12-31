import React, { useCallback, useRef, useState } from "react";
import { AppState, Pressable, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  Check,
  ChevronRight,
  CalendarPlus,
  Coffee,
  Footprints,
  Film,
  Handshake,
  LockKeyhole,
  RefreshCw,
} from "lucide-react-native";
import { useBeacon } from "@/src/shared/store";
import { supabase } from "@/src/shared/supabase";
import { Button, IconButton, Loading, Screen, useTheme } from "@/src/shared/ui";
import { Postcard } from "@/src/shared/Postcard";
import { ProfileAvatar } from "../profile/ProfileAvatar";
import { ideas, trustedFriends, type Idea, type PickRow } from "./together";
import { AddFriends, FriendPicker } from "./FriendPicker";

const icons = { coffee: Coffee, walk: Footprints, movie: Film };
const planTitles = {
  coffee: "Coffee break",
  walk: "Go for a walk",
  movie: "Watch a movie",
};
export default function DoubleYesScreen() {
  const { userId, viewerEpoch, data, loading } = useBeacon();
  const { friendId } = useLocalSearchParams<{ friendId?: string }>();
  if (loading || (userId && data.viewer_id !== userId)) return <Loading />;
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
      if (demo) return;
      void load();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      return () => {
        subscription.remove();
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
  const entries = (demo ? (data.demo_picks ?? []) : rows).filter((r) =>
    byId.has(r.friend_id),
  );
  const picked = entries.find(
    (p) => p.friend_id === friend?.id && p.idea === idea,
  );
  const matched = picked?.matched;
  const activity = ideas[idea].toLowerCase();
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
        !demo && (
          <IconButton label="Refresh picks" onPress={() => void load()}>
            <RefreshCw color={colors.accent} size={19} />
          </IconButton>
        )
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose friend"
            accessibilityValue={{ text: friend.name }}
            onPress={() => setChoosing(true)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              minHeight: 60,
              paddingBottom: 12,
              borderBottomWidth: 1,
              borderColor: colors.line,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <ProfileAvatar profile={friend} size={42} />
            <Text
              numberOfLines={2}
              style={{
                flex: 1,
                color: colors.ink,
                fontSize: 17,
                fontWeight: "600",
              }}
            >
              {friend.name}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={{ color: colors.accent, fontWeight: "600" }}>
                Change
              </Text>
              <ChevronRight size={17} color={colors.accent} />
            </View>
          </Pressable>
          <Text
            style={{
              fontSize: 22,
              fontWeight: "700",
              letterSpacing: -0.45,
              color: colors.ink,
              marginTop: 12,
            }}
          >
            What sounds fun?
          </Text>
          <View
            style={{
              flexDirection: "row",
              gap: 8,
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
                    flex: 1,
                    gap: 7,
                    minHeight: 124,
                    justifyContent: "space-between",
                    padding: 8,
                    overflow: "hidden",
                    borderRadius: 14,
                    borderWidth: 2,
                    borderColor: idea === k ? colors.accent : "transparent",
                    backgroundColor: "#101732",
                  }}
                >
                  <Postcard scene={k === "coffee" ? "sunset" : k === "walk" ? "park" : "twilight"} />
                  <View style={{flexDirection:"row", alignItems:"center", justifyContent:"space-between"}}>
                    <View style={{borderRadius:10, padding:6, backgroundColor:"rgba(7,14,38,0.74)"}}>
                      <Symbol color="#fff" size={17} />
                    </View>
                    {idea === k && <View style={{backgroundColor: colors.accent, padding:3, borderRadius:10}}>
                      <Check size={13} color={colors.onAccent} strokeWidth={3} />
                    </View>}
                  </View>
                  <Text
                    style={{
                      fontWeight: "700",
                      color: "#fff",
                      fontSize: 14,
                    }}
                  >
                    {ideas[k]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {!error && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 9,
                minHeight: 48,
              }}
            >
              {matched ? (
                <Handshake size={23} color={colors.secondary} />
              ) : (
                <LockKeyhole size={16} color={colors.muted} />
              )}
              <Text
                accessibilityLiveRegion="polite"
                style={[
                  label,
                  { flex: 1 },
                  matched && { color: colors.ink, fontWeight: "600" },
                ]}
              >
                {matched
                  ? `You’re both up for ${activity}!`
                  : picked
                    ? "Pick saved. It stays private until you both choose it."
                    : "Your pick stays private until you both choose it."}
              </Text>
            </View>
          )}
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
              icon={<CalendarPlus size={20} color={colors.onAccent} />}
              onPress={() =>
                router.push({
                  pathname: "/create",
                  params: {
                    editor: "yes",
                    inviteeIds: JSON.stringify([friend.id]),
                    prefillTitle: planTitles[idea],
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
              title={`Pick ${activity}`}
              loading={busy}
              icon={<Handshake size={19} color={colors.onAccent} />}
              onPress={() => void load({ friend: friend.id, idea, want: true })}
            />
          )}
          {picked && !error && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              style={{
                minHeight: 44,
                justifyContent: "center",
                alignItems: "center",
              }}
              onPress={() =>
                void load({ friend: friend.id, idea, want: false })
              }
            >
              <Text style={{ color: colors.red, fontWeight: "600" }}>
                Undo pick
              </Text>
            </Pressable>
          )}
          {entries.some((p) => p !== picked) && (
            <View style={{ gap: 4, marginTop: 10 }}>
              <Text
                style={{ fontSize: 17, fontWeight: "700", color: colors.ink }}
              >
                Other picks
              </Text>
              {entries
                .filter((p) => p !== picked)
                .map((p) => (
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
                      {p.matched ? "Both picked" : "Private"}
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
