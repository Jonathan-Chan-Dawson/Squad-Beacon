import {LocationMessage} from "./LocationMessage";
import { CalendarDays, Coffee, MessageCircle, CornerDownLeft } from "lucide-react-native";
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Keyboard, Text, View, type ViewToken } from "react-native";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import Animated, { FadeInDown } from "react-native-reanimated";
import { MotionPressable } from "@/src/shared/MotionPressable";
import { useDesignTheme, useReducedMotion } from "@/src/shared/design-system";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import { radius, space } from "@/src/theme/data";
import type { Profile } from "@/src/shared/types";
import { messagesAreGrouped } from "./readMarkers";
import { BeaconMessagePreview } from "./BeaconMessagePreview";
import type {
  CanonicalChatMessage,
  QueuedChatMessage,
} from "./optimisticQueue";

export type ChatListEvent =
  | { kind: "message"; message: CanonicalChatMessage | QueuedChatMessage }
  | { kind: "card"; id: string; createdAt: string; content: ReactNode };
const eventId = (event: ChatListEvent) =>
  event.kind === "message" ? event.message.id : event.id;
const eventDate = (event: ChatListEvent) =>
  event.kind === "message" ? event.message.createdAt : event.createdAt;
const day = (date: string) => new Date(date).toLocaleDateString();

function Bubble({
  message,
  own,
  grouped,
  groupMode,
  profile,
  onRetry,
  retryDisabled,
  onAuthorPress,
  onReply,
  replyBody,
}: {
  message: CanonicalChatMessage | QueuedChatMessage;
  own: boolean;
  grouped: boolean;
  groupMode: boolean;
  profile?: Profile;
  onRetry: (id: string) => void;
  retryDisabled: boolean;
  onAuthorPress?: (id: string) => void;
  onReply?: (id: string) => void;
  replyBody?: string;
}) {
  const { colors } = useDesignTheme();
  const reducedMotion = useReducedMotion();
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const state = "state" in message ? message.state : undefined;
  if ("locationRef" in message && message.locationRef) return <LocationMessage id={message.locationRef} author={message.authorId}/>;
  return (
    <Animated.View
      entering={state && !reducedMotion ? FadeInDown.duration(180) : undefined}
      style={{
        flexDirection: "row",
        justifyContent: own ? "flex-end" : "flex-start",
        alignItems: "flex-end",
        gap: space.xs,
        paddingTop: grouped ? 3 : space.sm,
        paddingBottom: 2,
      }}
    >
      {!own && groupMode ? (
        <View style={{ width: 44 }}>
          {!grouped && profile && onAuthorPress ? (
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel={`View ${profile.name}'s profile`}
              onPress={() => {
                Keyboard.dismiss();
                onAuthorPress(profile.id);
              }}
              style={{
                minHeight: 44,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ProfileAvatar profile={profile} size={28} />
            </MotionPressable>
          ) : !grouped ? (
            <ProfileAvatar profile={profile} size={28} />
          ) : null}
        </View>
      ) : null}
      <View style={{ maxWidth: "82%", flexShrink: 1, minWidth: 0, gap: 3 }}>
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={
            state === "failed"
              ? `${message.body}. Failed, tap to retry`
              : message.body
          }
          accessibilityHint={
            state === "failed"
              ? "Try sending this message again"
              : "Reveals the message time"
          }
          disabled={state === "failed" && retryDisabled}
          onPress={() =>
            state === "failed"
              ? onRetry(message.id)
              : setRevealedId(revealedId === message.id ? null : message.id)
          }
          style={{
            minHeight: 44,
            borderRadius: radius.md + 3,
            borderBottomLeftRadius: own ? radius.md + 3 : 6,
            borderBottomRightRadius: own ? 6 : radius.md + 3,
            paddingHorizontal: 13,
            paddingVertical: 9,
            justifyContent: "center",
            backgroundColor: own ? colors.accent : colors.surface,
          }}
        >
          {message.replyToId ? <Text numberOfLines={1} style={{ color: own ? colors.onAccent : colors.textSecondary, fontSize: 11, marginBottom: 4 }}>
            {replyBody ? `Reply to ${replyBody}` : "Reply to an unavailable message"}
          </Text> : null}
          {!own && !grouped && groupMode ? (
            <Text
              accessibilityRole={
                profile && onAuthorPress ? "button" : undefined
              }
              accessibilityLabel={
                profile && onAuthorPress
                  ? `View ${profile.name}'s profile`
                  : undefined
              }
              onPress={
                profile && onAuthorPress
                  ? (event) => {
                      event.stopPropagation();
                      Keyboard.dismiss();
                      onAuthorPress(profile.id);
                    }
                  : undefined
              }
              style={{
                color: colors.accent,
                fontWeight: "600",
                fontSize: 12,
                lineHeight: 17,
                marginBottom: 3,
              }}
            >
              {profile?.name ?? "Member"}
            </Text>
          ) : null}
          <Text
            style={{
              color: own ? colors.onAccent : colors.textPrimary,
              fontSize: 15,
              lineHeight: 21,
            }}
          >
            {message.body}
          </Text>
        </MotionPressable>
        {onReply && !state && revealedId === message.id ? (
          <MotionPressable accessibilityRole="button" accessibilityLabel="Reply to message" onPress={() => onReply(message.id)} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ color: colors.accent, fontSize: 13 }}>Reply</Text>
          </MotionPressable>
        ) : null}
        <BeaconMessagePreview body={message.body} />
        {!grouped || revealedId === message.id ? (
          <Text
            style={{
              color: colors.textSecondary,
              fontSize: 11,
              textAlign: own ? "right" : "left",
            }}
          >
            {new Date(message.createdAt).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
          </Text>
        ) : null}
        {state === "sending" || state === "failed" ? (
          <Text
            style={{
              color: state === "failed" ? colors.danger : colors.textSecondary,
              fontSize: 11,
              textAlign: "right",
            }}
          >
            {state === "sending" ? "Sending…" : "Failed, tap to retry"}
          </Text>
        ) : null}
        {state === "failed" && "error" in message && message.error ? (
          <Text style={{ color: colors.danger, fontSize: 11 }}>
            {message.error}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

export function ChatBubbleList({
  events,
  viewerId,
  profileForAuthor,
  onRetry,
  retryDisabled,
  onOpener,
  focusedId,
  scopeKey,
  onAuthorPress,
  onReply,
  presentation = "group",
  firstUnreadId,
  onLatestVisible,
  sendSignal = 0,
}: {
  events: ChatListEvent[];
  viewerId: string | null;
  profileForAuthor: (id: string) => Profile | undefined;
  onRetry: (id: string) => void;
  retryDisabled: boolean;
  onOpener?: (body: string) => void;
  focusedId?: string;
  scopeKey: string;
  onAuthorPress?: (id: string) => void;
  onReply?: (id: string) => void;
  presentation?: "direct" | "group";
  firstUnreadId?: string;
  onLatestVisible?: (id: string | null) => void;
  sendSignal?: number;
}) {
  const replyBodies = new Map(events.flatMap((event) => event.kind === "message" && !("state" in event.message) ? [[event.message.id, event.message.body] as const] : []));
  const { colors } = useDesignTheme();
  const reducedMotion = useReducedMotion();
  const list = useRef<FlashListRef<ChatListEvent>>(null);
  const focused = useRef("");
  const focusAttempt = useRef({ count: 0, pending: false });
  const [initialUnread] = useState(firstUnreadId);
  const targetId =
    (focusedId && events.some((event) => eventId(event) === focusedId)
      ? focusedId
      : undefined) ?? initialUnread;
  const nearBottom = useRef(!targetId);
  const [showJump, setShowJump] = useState(false);
  const latestCanonical = events
    .filter((event) => event.kind === "message" && !("state" in event.message))
    .at(-1);
  const latestId =
    latestCanonical?.kind === "message"
      ? latestCanonical.message.id
      : undefined;
  const viewableIds = useRef(new Set<string>());
  const visibleCallback = useRef({ latestId, onLatestVisible });
  useLayoutEffect(() => {
    visibleCallback.current = { latestId, onLatestVisible };
  }, [latestId, onLatestVisible]);
  const visibility = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<ChatListEvent>[] }) => {
      viewableIds.current = new Set(
        viewableItems
          .filter((token) => token.isViewable)
          .map((token) => eventId(token.item)),
      );
      const { latestId: latest, onLatestVisible: callback } =
        visibleCallback.current;
      callback?.(latest && viewableIds.current.has(latest) ? latest : null);
    },
    [],
  );
  useEffect(() => {
    onLatestVisible?.(
      latestId && viewableIds.current.has(latestId) ? latestId : null,
    );
  }, [latestId, onLatestVisible]);
  useEffect(() => {
    if (sendSignal > 0) {
      nearBottom.current = true;
      void list.current?.scrollToEnd({ animated: !reducedMotion });
    }
  }, [sendSignal, reducedMotion]);
  const focusedIndex = targetId
    ? events.findIndex((event) => eventId(event) === targetId)
    : -1;
  const focus = () => {
    const identity = `${scopeKey}:${targetId ?? ""}`;
    if (
      focusedIndex >= 0 &&
      focused.current !== identity &&
      !focusAttempt.current.pending &&
      focusAttempt.current.count < 3 &&
      list.current
    ) {
      focusAttempt.current = {
        count: focusAttempt.current.count + 1,
        pending: true,
      };
      void list.current
        ?.scrollToIndex({
          index: focusedIndex,
          animated: false,
          viewPosition: 0.3,
        })
        .then(() => {
          focused.current = identity;
        })
        .catch(() => undefined)
        .finally(() => {
          focusAttempt.current.pending = false;
        });
    }
  };
  useEffect(() => {
    focused.current = "";
    focusAttempt.current = { count: 0, pending: false };
    focus();
  }, [focusedId, scopeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <FlashList
        testID="chat-history"
        key={scopeKey}
        ref={list}
        data={events}
        keyExtractor={eventId}
        onLoad={focus}
        onCommitLayoutEffect={focus}
        style={{ flex: 1, minHeight: 0 }}
        onViewableItemsChanged={visibility}
        viewabilityConfig={{
          itemVisiblePercentThreshold: 20,
          minimumViewTime: 150,
        }}
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } =
            event.nativeEvent;
          const bottom =
            contentSize.height - contentOffset.y - layoutMeasurement.height <
            layoutMeasurement.height * 0.2;
          nearBottom.current = bottom;
          setShowJump(!bottom);
        }}
        onLayout={() => {
          if (nearBottom.current)
            void list.current?.scrollToEnd({ animated: false });
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // FlashList 2 removed inverted: use its supported bottom anchoring with chronological data.
        maintainVisibleContentPosition={{
          startRenderingFromBottom: !targetId,
          autoscrollToBottomThreshold: 0.2,
          animateAutoScrollToBottom: !reducedMotion,
        }}
        contentContainerStyle={{ paddingVertical: space.sm }}
        ListEmptyComponent={
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Text
              style={{
                color: colors.textPrimary,
                fontSize: 21,
                fontWeight: "700",
              }}
            >
              Start with a hello
            </Text>
            {onOpener && <Text style={{ color: colors.textSecondary }}>
              Pick a draft, then edit it before sending.
            </Text>}
            {onOpener && ([
              ["Hey! How’s your day?", MessageCircle],
              ["Want to make a plan?", CalendarDays],
              ["Coffee this weekend?", Coffee],
            ] as const).map(([opener, Icon]) => (
              <MotionPressable
                key={opener}
                accessibilityRole="button"
                accessibilityLabel={`Insert: ${opener}`}
                onPress={() => onOpener(opener)}
                style={{
                  flexDirection: "row", alignItems: "center", gap: space.sm,
                  minHeight: 48, paddingVertical: space.sm,
                  borderBottomWidth: 1, borderColor: colors.border,
                }}
              >
                <Icon size={18} color={colors.accent} />
                <Text style={{ flex: 1, color: colors.textPrimary }}>{opener}</Text>
                <CornerDownLeft size={16} color={colors.textSecondary} />
              </MotionPressable>
            ))}
          </View>
        }
        renderItem={({ item, index }) => {
          const previous = events[index - 1];
          const newDay =
            !previous || day(eventDate(previous)) !== day(eventDate(item));
          const grouped =
            !newDay &&
            previous?.kind === "message" &&
            item.kind === "message" &&
            messagesAreGrouped(previous.message, item.message);
          return (
            <View>
              {newDay ? (
                <Text
                  style={{
                    color: colors.textSecondary,
                    fontSize: 11,
                    textAlign: "center",
                    paddingVertical: 12,
                  }}
                >
                  {day(eventDate(item))}
                </Text>
              ) : null}
              {eventId(item) === initialUnread ? (
                <Text
                  style={{
                    color: colors.textSecondary,
                    textAlign: "center",
                    fontSize: 11,
                    paddingVertical: 8,
                  }}
                >
                  Unread messages
                </Text>
              ) : null}
              {item.kind === "card" ? (
                <View style={{ paddingVertical: space.sm }}>
                  {item.content}
                </View>
              ) : (
                <Bubble
                  message={item.message}
                  own={item.message.authorId === viewerId}
                  grouped={grouped}
                  groupMode={presentation === "group"}
                  profile={profileForAuthor(item.message.authorId)}
                  onRetry={onRetry}
                  retryDisabled={retryDisabled}
                  onAuthorPress={onAuthorPress}
                  onReply={onReply}
                  replyBody={item.message.replyToId ? replyBodies.get(item.message.replyToId) : undefined}
                />
              )}
            </View>
          );
        }}
      />
      {showJump ? (
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel="Jump to latest messages"
          onPress={() => {
            nearBottom.current = true;
            setShowJump(false);
            void list.current?.scrollToEnd({ animated: !reducedMotion });
          }}
          style={{
            position: "absolute",
            maxWidth: "90%",
            right: 8,
            bottom: 8,
            minHeight: 44,
            paddingHorizontal: 14,
            borderRadius: 22,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            justifyContent: "center",
          }}
        >
          <Text numberOfLines={1} style={{ color: colors.accent }}>
            Jump to latest ↓
          </Text>
        </MotionPressable>
      ) : null}
    </View>
  );
}
