import { Postcard } from "@/src/shared/Postcard";
import { CommunityAvatar } from "./CommunityAvatar";
import React, { useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Swipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { BellOff, CircleUserRound, Radio, Star } from "lucide-react-native";
import type { HubConversation } from "../hubState";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import { Button, useTheme } from "@/src/shared/ui";

export function HubConversationRow({
  chat,
  onProfile,
  onOpen,
  onFavorite,
  onGestureActive,
}: {
  chat: HubConversation;
  onProfile: () => void;
  onOpen: () => void;
  onFavorite: () => Promise<void>;
  onGestureActive: (active: boolean) => void;
}) {
  const { colors, styles, semanticColors, tokens } = useTheme();
  const fallbackTone = Array.from(chat.id).reduce((seed, letter) => (seed * 31 + letter.charCodeAt(0)) >>> 0, 0);
  const fallbackColor = [semanticColors.accent, semanticColors.success, semanticColors.textSecondary][fallbackTone % 3];
  const memberCount = chat.kind === "squad" ? chat.memberCount : undefined;
  const squadHint =
    memberCount === undefined
      ? undefined
      : `Squad chat, ${memberCount} ${memberCount === 1 ? "member" : "members"}`;
  const ref = useRef<SwipeableMethods>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const terminalGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-12, 12])
        .failOffsetY([-16, 16])
        .runOnJS(true)
        .onStart(() => onGestureActive(true))
        .onFinalize(() => onGestureActive(false)),
    [onGestureActive],
  );
  async function favorite() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await onFavorite();
      ref.current?.close();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Couldn't update this favorite.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
      onGestureActive(false);
    }
  }
  const date = Date.parse(chat.latest);
  const today =
    Number.isFinite(date) &&
    new Date(date).toDateString() === new Date().toDateString();
  const timestamp = Number.isFinite(date)
    ? today
      ? new Date(date).toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
        })
      : new Date(date).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        })
    : "";
  return (
    <View>
      <GestureDetector gesture={terminalGesture}>
        <Swipeable
          ref={ref}
          simultaneousWithExternalGesture={terminalGesture}
          overshootRight={false}
          friction={2}
          rightThreshold={50}
          onSwipeableOpen={() => onGestureActive(false)}
          onSwipeableOpenStartDrag={() => onGestureActive(true)}
          onSwipeableClose={() => onGestureActive(false)}
          onSwipeableCloseStartDrag={() => onGestureActive(true)}
          renderRightActions={() => (
            <View
              style={{
                width: 94,
                padding: 6,
                justifyContent: "center",
                backgroundColor: colors.lime,
              }}
            >
              <Button
                compact
                title={busy ? "Saving…" : chat.starred ? "Unstar" : "Star"}
                disabled={busy}
                onPress={() => {
                  void favorite();
                }}
              />
            </View>
          )}
        >
          <View
            style={{
              minHeight: 66,
              flexDirection: "row",
              alignItems: "center",
              gap: 9,
              backgroundColor: colors.bg,
              paddingHorizontal: 2,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${chat.kind === "squad" ? "squad profile" : "profile"} avatar ${chat.name}`}
              accessibilityHint={squadHint ?? chat.freeLabel}
              onPress={onProfile}
              style={{
                width: 46,
                height: 46,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {chat.kind === "squad" ? (
                <View style={{ width: 44, height: 44, borderRadius: 14, overflow: "hidden", backgroundColor: colors.white }}>
                  <Postcard scene={(["sunset", "twilight", "park"] as const)[fallbackTone % 3]} shade={false} />
                  <View style={{ position: "absolute", bottom: 0, right: 0, backgroundColor: colors.bg, borderTopLeftRadius: 10 }}>
                    <CommunityAvatar iconKey={chat.iconKey} size={23} />
                  </View>
                </View>
              ) : chat.profile ? (
                <ProfileAvatar profile={chat.profile} size={42} />
              ) : (
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: fallbackColor + "18",
                  alignItems: "center", justifyContent: "center" }}>
                  <CircleUserRound color={fallbackColor} size={28} strokeWidth={1.6} />
                </View>
              )}
              {chat.freeLabel && (
                <View
                  pointerEvents="none"
                  accessibilityLabel={chat.freeLabel}
                  style={{
                    position: "absolute", bottom: 1, right: 1,
                    width: 14, height: 14, borderRadius: 7,
                    backgroundColor: tokens.availability.available.color,
                    borderColor: colors.bg, borderWidth: 2,
                  }}
                />
              )}
              {chat.starred ? (
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    right: -2,
                    top: -2,
                    backgroundColor: colors.lime,
                    borderRadius: 10,
                    padding: 3,
                    borderWidth: 2,
                    borderColor: colors.bg,
                  }}
                >
                  <Star size={11} color={colors.green} fill={colors.green} />
                </View>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Message ${chat.name}`}
              accessibilityHint={squadHint}
              accessibilityActions={[
                {
                  name: "favorite",
                  label: chat.starred
                    ? "Unstar conversation"
                    : "Star conversation",
                },
              ]}
              onAccessibilityAction={(event) => {
                if (event.nativeEvent.actionName === "favorite")
                  void favorite();
              }}
              onLongPress={() => {
                void favorite();
              }}
              onPress={onOpen}
              style={{
                flex: 1,
                minHeight: 66,
                borderBottomWidth: 0.5,
                borderBottomColor: colors.line + "99",
                justifyContent: "center",
                gap: 4,
                paddingRight: 4,
              }}
            >
              <View
                style={{ flexDirection: "row", gap: 6, alignItems: "center" }}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.body,
                    { flex: 1, fontSize: 15, letterSpacing: -0.24, fontWeight: chat.unread > 0 ? "700" : "600" },
                  ]}
                >
                  {chat.name}
                </Text>
                {timestamp ? (
                  <Text
                    style={[
                      styles.label,
                      { fontSize: 12, fontWeight: "500", color: chat.unread > 0 ? colors.green : colors.muted },
                    ]}
                  >
                    {timestamp}
                  </Text>
                ) : null}
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                {chat.pingId ? (
                  <Radio
                    size={14}
                    color={colors.green}
                    accessibilityLabel="Latest item is a Ping"
                  />
                ) : null}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.muted,
                    { flex: 1, fontSize: 13, lineHeight: 18, color: chat.unread > 0 ? colors.ink : colors.muted, fontWeight: chat.unread ? "500" : "400" },
                  ]}
                >
                  {chat.pingId ? chat.preview.replace(/^Ping:\s*/i, "") : chat.preview}
                </Text>
                {chat.muted ? <BellOff size={15} color={colors.muted} accessibilityLabel="Muted conversation" /> : null}
                {chat.unread > 0 ? (
                  <View
                    style={{
                      minWidth: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor: colors.green,
                      paddingHorizontal: 5,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      accessibilityLabel={`${chat.unread} unread messages`}
                      style={[styles.label, { fontSize: 12, color: semanticColors.onAccent }]}
                    >
                      {chat.unread > 99 ? "99+" : chat.unread}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
          </View>
        </Swipeable>
      </GestureDetector>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
