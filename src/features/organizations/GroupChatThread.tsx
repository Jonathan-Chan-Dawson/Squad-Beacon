import { RowChevron } from "@/src/shared/RowChevron";
import { NotificationMenu } from "@/src/features/messages/NotificationMenu";
import { useChatNotificationFocus } from "@/src/features/messages/useChatNotificationFocus";
import { PlanChatPreview } from "@/src/features/plans/PlanChatPreview";
import { LinkedPlanningBeacon } from "@/src/features/planning/ConnectedPlanningActions";
import { PlanningTypeIcon } from "@/src/features/planning/PlanningKindSelector";
import { PlanningResults } from "@/src/features/planning/PlanningResults";
import { planningPhase } from "@/src/features/planning/planningPresentation";
import { planningKindLabels } from "@/src/features/planning/planningLabels";
import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  canReadPlanningThread,
  normalizePlanningData,
  canRespondToPlanningThread,
} from "@/src/features/planning/domain";
import { canReadOrganizationMembers } from "./domain";
import { activeSquadMembership, squadCurrentAndNextActivities } from "@/src/features/people/squadProfile";
import { ChatBeaconCard } from "@/src/features/messages/BeaconMessagePreview";
import { canViewProfile } from "@/src/features/profile/privacy";
import { Button, Sheet } from "@/src/shared/ui";
import { useNow } from "@/src/shared/useNow";
import { useChatReadPosition } from "@/src/features/messages/useChatReadPosition";
import { compareChatMessages } from "@/src/features/messages/readMarkers";
import { useBeacon } from "@/src/shared/store";
import { useDesignTheme } from "@/src/shared/design-system";
import { ChatKeyboardFrame } from "@/src/features/messages/ChatKeyboard";
import {
  ChatBubbleList,
  type ChatListEvent,
} from "@/src/features/messages/ChatBubbleList";
import { ChatComposer } from "@/src/features/messages/ChatComposer";
import { useOptimisticChat } from "@/src/features/messages/useOptimisticChat";
import type { GroupMessageScope } from "./types";

export function GroupChatThread({
  scope,
  organizationId,
  squadId,
  focusedPingId,
  onMoreActions,
}: {
  scope: GroupMessageScope;
  organizationId?: string;
  squadId?: string;
  focusedPingId?: string;
  onMoreActions?: () => void;
}) {
  const { colors } = useDesignTheme();
  const { data, userId, act } = useBeacon();
  const router = useRouter();
  const now = useNow();
  const [itemsOpen, setItemsOpen] = useState(false);
  const [replyId, setReplyId] = useState<string>();
  const [sendSignal, setSendSignal] = useState(0);
  const scopeId = scope === "organization" ? organizationId : squadId;
  const canWrite =
    !!scopeId &&
    !!userId &&
    data.viewer_id === userId &&
    (scope === "squad"
      ? !!activeSquadMembership(data, scopeId, userId)
      : canReadOrganizationMembers(data, scopeId, userId));
  const schedule = useMemo(() =>
    canWrite && scope === "squad" && scopeId && userId
      ? squadCurrentAndNextActivities(data, scopeId, userId, now)
      : null, [canWrite, scope, scopeId, userId, data, now]);
  const pinned = schedule?.current ?? schedule?.next;
  const group = canWrite
    ? data.group_messages.filter(
        (message) =>
          message.scope === scope &&
          (scope === "organization"
            ? message.organization_id === scopeId
            : message.squad_id === scopeId) &&
          !data.blocks.some(
            (block) =>
              (block.blocker_id === userId &&
                block.blocked_id === message.author_id) ||
              (block.blocker_id === message.author_id &&
                block.blocked_id === userId),
          ),
      )
    : [];
  const canonical = group.map((message) => ({
    id: message.id,
    authorId: message.author_id,
    body: message.body,
    createdAt: message.created_at,
          replyToId: message.reply_to_id ?? undefined,
  }));
  const conversationKey = `${userId ?? "signed-out"}:${scope}:${scopeId ?? "unavailable"}`;
  const chat = useOptimisticChat({
    scope: conversationKey,
    authorId: userId,
    canonical,
    canWrite,
    send: (body, replyToId) =>
      act("send_group_message", {
        scope,
        ...(scope === "organization"
          ? { organization_id: scopeId }
          : { squad_id: scopeId }),
        body,
        ...(replyToId ? { reply_to_id: replyToId } : {}),
      }),
  });
  const planning =
    canWrite && scope === "squad" && userId
      ? normalizePlanningData(data).planning_threads.filter(
          (thread) =>
            thread.audience === "squad" &&
            thread.audience_id === scopeId &&
            thread.status !== "cancelled" &&
            canReadPlanningThread(data, thread, userId),
        )
      : [];
  const activeItems = planning.filter(thread => planningPhase(thread, now) === "collecting");
  const reply = canonical.find((row) => row.id === replyId);
  const replyingEnabled = canWrite && !!(data.is_demo || data.capabilities?.smart_notifications);
  useChatNotificationFocus(scope === "squad" ? "squad_chat" : "organization_chat", scopeId, canWrite);
  const read = useChatReadPosition({
    scopeKey: conversationKey,
    canonical,
    marker: data.group_message_reads.find(
      (row) =>
        row.user_id === userId &&
        row.scope === scope &&
        row.scope_id === scopeId,
    ),
    action: "mark_group_chat_read",
    payload: { scope, squad_id: squadId, organization_id: organizationId },
    enabled: canWrite,
  });
  function openItem(id: string) {
    if (!planning.some((thread) => thread.id === id)) return;
    setItemsOpen(false);
    router.push({ pathname: "/council/[id]", params: { id } });
  }
  const events: ChatListEvent[] = [
    ...canonical,
    ...(canWrite ? chat.rows : []),
  ].map((message) => ({ kind: "message", message }));
  for (const message of group.filter(m=>m.plan_id)) {
    events.push({kind:"card",id:`plan:${message.id}`,createdAt:message.created_at,content:<PlanChatPreview planId={message.plan_id!} />});
  }
  for (const thread of planning) {
    const canReply =
      !!userId &&
      thread.kind !== "draw" &&
      thread.owner_id !== userId &&
      canRespondToPlanningThread(data, thread, userId, now);
    const phase = planningPhase(thread, now);
    events.push({
      kind: "card",
      id: thread.id,
      createdAt: thread.created_at,
      content: (
        <View style={{ borderRadius: 16, paddingHorizontal: 12, paddingBottom: 9, backgroundColor: colors.surface }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${thread.kind} ${thread.title}`}
          onPress={() => openItem(thread.id)}
          style={{
            minHeight: 64,
            paddingVertical: 8,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <PlanningTypeIcon kind={thread.kind} size={30} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              {planningKindLabels[thread.kind]}
            </Text>
            <Text
              numberOfLines={2}
              style={{
                color: colors.textPrimary,
                fontWeight: "600",
                marginTop: 3,
              }}
            >
              {thread.title}
            </Text>
          </View>
          <Text style={{ color: colors.accent, fontSize: 13, fontWeight: "600", backgroundColor: colors.surfaceRaised, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 7 }}>
            {canReply ? "Respond" : "Open"}
          </Text>
        </Pressable>
        {phase === "materialized" && <LinkedPlanningBeacon thread={thread} compact />}
        <PlanningResults threadId={thread.id} compact={phase === "collecting"}
          onEdit={canReply ? () => openItem(thread.id) : undefined} />
        </View>
      ),
    });
  }
  const eventDate = (event: ChatListEvent) =>
    event.kind === "message" ? event.message.createdAt : event.createdAt;
  events.sort((a, b) =>
    compareChatMessages(
      {
        id: a.kind === "message" ? a.message.id : a.id,
        createdAt: eventDate(a),
      },
      {
        id: b.kind === "message" ? b.message.id : b.id,
        createdAt: eventDate(b),
      },
    ),
  );
  return (
    <ChatKeyboardFrame
      compact={scope === "organization"}
      avoidKeyboard={scope !== "organization"}
    >
      {pinned && !focusedPingId && (
        <ChatBeaconCard beacon={pinned} pinned={schedule?.current ? "Live" : "Up next"} />
      )}
      {activeItems.length ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${activeItems.length} active planning items`}
          onPress={() =>
            activeItems.length === 1
              ? openItem(activeItems[0].id)
              : setItemsOpen(true)
          }
          style={{
            minHeight: 44,
            paddingHorizontal: 12,
            borderRadius: 10,
            backgroundColor: pinned ? undefined : colors.surface,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <PlanningTypeIcon kind={activeItems[0].kind} size={26} />
          <Text
            numberOfLines={1}
            style={{ flex: 1, color: colors.textPrimary, fontSize: 14, fontWeight: "600" }}
          >
            {activeItems.length === 1
              ? `${planningKindLabels[activeItems[0].kind]} · ${activeItems[0].title}`
              : `${activeItems.length} active decisions`}
          </Text>
          <RowChevron color={colors.textSecondary} />
        </Pressable>
      ) : null}
      {canWrite && scope === "organization" && scopeId ? <NotificationMenu scope="organization_chat" target={scopeId} /> : null}
      <ChatBubbleList
        presentation="group"
        firstUnreadId={read.firstUnreadId}
        onLatestVisible={read.onLatestVisible}
        sendSignal={sendSignal}
        onAuthorPress={(id) =>
          router.push({ pathname: "/person/[id]", params: { id } })
        }
        events={events}
        viewerId={userId}
        scopeKey={conversationKey}
        focusedId={focusedPingId}
        profileForAuthor={(id) => {
          const profile = data.profiles.find((item) => item.id === id);
          return profile && userId && canViewProfile(data, profile, userId)
            ? profile
            : undefined;
        }}
        onRetry={(id) => {
          const originalReply = chat.rows.find((row) => row.id === id)?.replyToId;
            void chat.submit(id).then((sent) => {
              if (sent && originalReply) setReplyId((current) => current === originalReply ? undefined : current);
            });
        }}
        retryDisabled={!canWrite || chat.busy}
        onOpener={chat.draft ? undefined : chat.setDraft}
        onReply={replyingEnabled ? setReplyId : undefined}
      />
      {canWrite ? (
        <ChatComposer
          reply={reply && replyingEnabled ? { body: reply.body, onCancel: () => setReplyId(undefined) } : undefined}
          body={chat.draft}
          onChange={chat.setDraft}
          onSend={() => {
            setSendSignal((value) => value + 1);
            void chat.submit(undefined, replyingEnabled ? reply?.id : undefined).then((sent) => {
                if (sent) setReplyId((current) => current === reply?.id ? undefined : current);
              });
          }}
          onMore={onMoreActions}
          busy={chat.busy}
          error={chat.error}
          placeholder="Message..."
        />
      ) : (
        <View style={{ paddingVertical: 12 }}>
          <Text style={{ color: colors.textSecondary }}>
            Only current members can use this chat.
          </Text>
        </View>
      )}
      <Sheet
        title="Active Pings, Votes & Draws"
        visible={itemsOpen && canWrite}
        onClose={() => setItemsOpen(false)}
      >
        {activeItems.map((thread) => (
          <Button
            secondary
            key={thread.id}
            title={`${thread.kind.toUpperCase()} · ${thread.title}`}
            onPress={() => openItem(thread.id)}
          />
        ))}
      </Sheet>
    </ChatKeyboardFrame>
  );
}
