import React, { useState } from "react";
import { Pressable, Share, Text, View } from "react-native";
import { router } from "expo-router";
import {
  UserPlus,
  AtSign,
  Check,
  QrCode,
  Share2,
  ChevronRight,
} from "lucide-react-native";
import { IdentityCard } from "@/src/features/onboarding/IdentityCard";
import { InviteQR } from "@/src/features/people/InviteQR";
import { friendInviteMessage } from "@/src/features/people/friendInvite";
import { useBeacon } from "@/src/shared/store";
import { friendIds } from "@/src/shared/domain";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import {
  Action,
  Button,
  Field,
  Screen,
  Sheet,
  Txt,
  useTheme,
} from "@/src/shared/ui";
export default function FindFriends() {
  const { data, userId, viewerEpoch, demo, act } = useBeacon(),
    { colors, styles } = useTheme(),
    [query, setQuery] = useState("");
  if (!demo) return <AddFriend key={userId + ":" + viewerEpoch} />;
  const friends = friendIds(data, userId!);
  const people = data.profiles.filter(
    (p) =>
      p.id !== userId &&
      !friends.includes(p.id) &&
      `${p.name} ${p.username} ${p.interests.join(" ")}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <Screen title="Find your people" eyebrow="" compactHeader create={false}>
      <Txt muted>
        Demo friends are fictional. You can simulate their replies.
      </Txt>
      <Field
        label="Find test friends"
        placeholder="Name, username, or interest"
        value={query}
        onChangeText={setQuery}
      />
      {people.map((p) => {
        const pending = data.friendships.find(
          (f) =>
            f.status === "pending" &&
            (f.sender_id === p.id || f.recipient_id === p.id),
        );
        return (
          <View
            key={p.id}
            style={{
              gap: 6,
              borderTopWidth: 1,
              borderTopColor: colors.border,
              paddingTop: 12,
            }}
          >
            <View style={styles.row}>
              <ProfileAvatar profile={p} size={42} />
              <View style={{ flex: 1 }}>
                <Text style={styles.h2}>{p.name}</Text>
                <Txt muted>@{p.username}</Txt>
                <Txt muted>{p.interests.join(" / ")}</Txt>
              </View>
            </View>
            {pending ? (
              <>
                <Action
                  title={`Simulate ${p.name.split(" ")[0]} accepting`}
                  secondary
                  run={() => act("accept_friend", { id: pending.id })}
                />
              </>
            ) : (
              <Action
                compact
                secondary
                icon={<UserPlus size={16} />}
                title={`Add ${p.name}`}
                run={() => act("friend_request", { username: p.username })}
              />
            )}
          </View>
        );
      })}
      {!people.length && (
        <Txt muted>
          {query.trim()
            ? "No matches. Try another name or interest."
            : "You’ve added everyone in the demo."}
        </Txt>
      )}
      <Button
        title="Back to Friends Now"
        secondary
        onPress={() =>
          router.canGoBack()
            ? router.back()
            : router.replace("/(tabs)/activities")
        }
      />
    </Screen>
  );
}

function AddFriend() {
  const { data, userId, act } = useBeacon();
  const { colors, styles, semanticColors } = useTheme();
  const [name, setName] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [code, setCode] = useState(false);
  const me =
    data.viewer_id === userId && data.profiles.find((p) => p.id === userId);
  const username = name.trim().replace(/^@/, "").toLowerCase();
  const invalid = username && !/^[a-z0-9_]{3,24}$/.test(username);
  const self = me && username === me.username;
  const sent = !!submitted && submitted === username;
  return (
    <Screen title="Find your people" eyebrow="" compactHeader create={false}>
      <View style={{ gap: 12 }}>
        <Field
          label="Friend’s username"
          value={name}
          onChangeText={(value) => setName(value.replace(/^\s*@/, ""))}
          placeholder="username"
          autoCorrect={false}
          autoCapitalize="none"
          leadingAdornment={<AtSign size={17} color={colors.muted} />}
        />
        {self || invalid ? (
          <Txt muted>
            {self
              ? "That’s your username."
              : "Use 3–24 letters, numbers or underscores."}
          </Txt>
        ) : null}
        {sent ? (
          <>
            <View
              accessibilityLiveRegion="polite"
              style={{ flexDirection: "row", gap: 8, padding: 12, backgroundColor: semanticColors.surface, borderRadius: 14 }}
            >
              <Check color={semanticColors.success} size={20} />
              <Text style={[styles.body, { flex: 1 }]}>
                If @{submitted} can receive requests, yours is on its way.
              </Text>
            </View>
            <Button
              title="See your people"
              onPress={() => router.replace("/(tabs)/activities")}
            />
          </>
        ) : (
          <Action
            title="Send friend request"
            icon={<UserPlus size={18} />}
            disabled={!me || !username || !!invalid || !!self}
            run={async () => {
              await act("friend_request", { username });
              setSubmitted(username);
            }}
          />
        )}
        {me && (
          <View
            style={{
              borderTopColor: colors.border,
              borderTopWidth: 1,
              marginTop: 8,
              paddingTop: 18,
              gap: 4,
            }}
          >
            <IdentityCard>
              <ProfileAvatar profile={me} size={44} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: "#CEDEF8", fontSize: 13 }}>Your username</Text>
                <Text selectable numberOfLines={1} adjustsFontSizeToFit style={{ fontWeight: "700", fontSize: 17, color: "white" }}>@{me.username}</Text>
              </View>
            </IdentityCard>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share invite link"
              onPress={() =>
                void Share.share({
                  message: friendInviteMessage(me.username),
                }).catch(() => setCode(true))
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                minHeight: 50,
                paddingHorizontal: 4,
              }}
            >
              <Share2 size={18} color={colors.green} />
              <Text style={[styles.body, { flex: 1 }]}>Share invite link</Text>
              <ChevronRight size={16} color={colors.muted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Show my QR code"
              onPress={() => setCode(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                minHeight: 50,
                paddingHorizontal: 4,
              }}
            >
              <QrCode size={18} color={colors.green} />
              <Text style={[styles.body, { flex: 1 }]}>Show my QR code</Text>
              <ChevronRight size={16} color={colors.muted} />
            </Pressable>
            <Sheet
              title={"@" + me.username}
              visible={code}
              onClose={() => setCode(false)}
            >
              {code && <InviteQR username={me.username} />}
            </Sheet>
          </View>
        )}
      </View>
    </Screen>
  );
}
