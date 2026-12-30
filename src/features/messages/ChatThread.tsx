import { CalendarDays, Clock3, MapPin, Radio, RadioTower } from "lucide-react-native";
import { ActionRow } from "@/src/shared/ContextMenu";
import {useSharingActions} from "@/src/features/profile/components/ProfileSonarCard";
import { useChatNotificationFocus } from "@/src/features/messages/useChatNotificationFocus";
import React, { useEffect, useId, useRef, useState } from "react";
import { Text, View, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useBeacon } from "@/src/shared/store";
import { useDesignTheme } from "@/src/shared/design-system";
import { canUseBeaconModules } from "@/src/features/beacons/beaconModules";
import {
  canWriteBeaconModule,
  isBeaconModuleEnabled,
} from "@/src/features/beacons/permissions";
import { selectPersonPreview } from "@/src/features/people/previews/personPreview";
import { canViewProfile } from "@/src/features/profile/privacy";
import { activeSquadMembership } from "@/src/features/people/squadProfile";
import { Button, Sheet } from "@/src/shared/ui";
import { ChatKeyboardFrame } from "./ChatKeyboard";
import { ChatBubbleList } from "./ChatBubbleList";
import { ChatComposer } from "./ChatComposer";
import { useOptimisticChat } from "./useOptimisticChat";
import { useChatReadPosition } from "./useChatReadPosition";
import { compareChatMessages } from "./readMarkers";

export function ChatThread({
  activityId,
  personId,
  inlineActions = false,
  onPerson,
}: {
  activityId?: string;
  personId?: string;
  inlineActions?: boolean;
  onPerson?: (id: string) => void;
}) {
  const { colors } = useDesignTheme();
  const { data, userId, act } = useBeacon();
  const router = useRouter();
  const [confirmLocation,setConfirmLocation]=useState(false);
  const sharing=useSharingActions();
  const [actionsOpen, setActionsOpen] = useState(false);
  const [replyId, setReplyId] = useState<string>();
  const [sendSignal, setSendSignal] = useState(0);
  const seed = useId();
  const intent = useRef(0);
  const activity = activityId
    ? data.activities.find((item) => item.id === activityId)
    : undefined;
  const matchesViewer = !!userId && data.viewer_id === userId;
  const person = personId
    ? selectPersonPreview(data, personId, userId)
    : undefined;
  const canRead =
    matchesViewer &&
    (activityId
      ? !!activity && canUseBeaconModules(data, activity, userId!)
      : !!person?.canMessage);
  const canWrite =
    canRead &&
    (activityId
      ? !!activity && canWriteBeaconModule(data, activity, userId!, "chat")
      : !!person?.canMessage);
  const canonical = canRead
    ? data.messages
        .filter((message) =>
          activityId
            ? message.activity_id === activityId
            : !message.activity_id &&
              ((message.author_id === userId &&
                message.recipient_id === personId) ||
                (message.author_id === personId &&
                  message.recipient_id === userId)),
        )
        .map((message) => ({
          id: message.id,
          authorId: message.author_id,
          body: message.body,
          locationRef: !activityId ? message.location_ref??undefined : undefined,
          createdAt: message.created_at,
          replyToId: message.reply_to_id ?? undefined,
        }))
    : [];
  const scope = `${userId ?? "signed-out"}:${activityId ? "beacon" : "dm"}:${activityId ?? personId ?? "unavailable"}`;
  const actionScope = useRef(scope);
  useEffect(() => {
    actionScope.current = scope;
    return () => {
      actionScope.current = "unmounted";
    };
  }, [scope]);
  const squadId =
    activity?.audience === "squad" &&
    activity.audience_id &&
    activeSquadMembership(data, activity.audience_id, userId)
      ? activity.audience_id
      : undefined;
  const navigateAfterClose = (navigate: () => void) => {
    setActionsOpen(false);
    const requestedScope = scope;
    setTimeout(() => {
      if (actionScope.current === requestedScope) navigate();
    }, 320);
  };
  const chat = useOptimisticChat({
    scope,
    authorId: userId,
    canonical,
    canWrite,
    send: (body, replyToId) =>
      act("send_message", {
        ...(activityId
          ? { activity_id: activityId }
          : { recipient_id: personId }),
        body,
        ...(replyToId ? { reply_to_id: replyToId } : {}),
      }),
  });
  const events = [...canonical, ...(canRead ? chat.rows : [])]
    .sort(compareChatMessages)
    .map((message) => ({ kind: "message" as const, message }));
  const reply = canonical.find((row) => row.id === replyId);
  const replyingEnabled = canWrite && !!(data.is_demo || data.capabilities?.smart_notifications) && !activityId;
  useChatNotificationFocus("dm", personId, canRead && !activityId);
  const read = useChatReadPosition({
    scopeKey: scope,
    canonical,
    marker: data.dm_message_reads.find(
      (row) => row.user_id === userId && row.peer_id === personId,
    ),
    action: "mark_dm_chat_read",
    payload: { peer_id: personId },
    enabled: canRead && !!personId && !activityId,
  });
  const readOnlyText = activityId
    ? canRead && activity
      ? activity.status === "cancelled"
        ? "This Beacon was cancelled. Earlier messages stay visible."
        : !isBeaconModuleEnabled(activity, "chat")
          ? "The host has paused chat. Earlier messages stay visible."
          : "Chat is read-only for this Beacon."
      : "Only the host and approved Going participants can use this chat."
    : "A current friendship is required to read and send messages.";
  return (
    <ChatKeyboardFrame compact={inlineActions}>
      <View
        style={{
          flex: 1,
          minHeight: 0,
          display: inlineActions && actionsOpen ? "none" : "flex",
        }}
      >
        <ChatBubbleList
          presentation={personId ? "direct" : "group"}
          firstUnreadId={read.firstUnreadId}
          onLatestVisible={read.onLatestVisible}
          sendSignal={sendSignal}
          events={events}
          viewerId={userId}
          scopeKey={scope}
          onAuthorPress={
            onPerson ??
            ((id) => router.push({ pathname: "/person/[id]", params: { id } }))
          }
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
          onOpener={chat.onOpener}
          onReply={replyingEnabled ? setReplyId : undefined}
        />
        {canWrite ? (
          <ChatComposer
            reply={reply && replyingEnabled ? { body: reply.body, onCancel: () => setReplyId(undefined) } : undefined}
            draft={chat.draft}
            onSend={() => {
              setSendSignal((value) => value + 1);
              void chat.submit(undefined, replyingEnabled ? reply?.id : undefined).then((sent) => {
                if (sent) setReplyId((current) => current === reply?.id ? undefined : current);
              });
            }}
            onMore={() => setActionsOpen(true)}
            busy={chat.busy}
            error={chat.error}
          />
        ) : (
          <View style={{ paddingVertical: 12 }}>
            <Text style={{ color: colors.textSecondary }}>{readOnlyText}</Text>
          </View>
        )}
      </View>
      {personId && !activityId && canWrite && <Sheet visible={confirmLocation} title="Share location" onClose={()=>setConfirmLocation(false)}>
        <View style={{gap:12}}>
          <Text style={{color:colors.textPrimary}}>Share your location with {data.profiles.find(p=>p.id===personId)?.name??"this friend"} for one hour?</Text>
          <Text style={{color:colors.textSecondary}}>{sharing.error||sharing.unavailable||"Approximate location updates while you use the app."}</Text>
          <Button title="Share location" disabled={sharing.busy||!!sharing.unavailable} onPress={async()=>{if(await sharing.share("direct",[personId]))setConfirmLocation(false)}}/>
          <Button secondary title="Cancel" onPress={()=>setConfirmLocation(false)}/>
        </View>
      </Sheet>}
      <ChatActions
        inline={inlineActions}
        title="Add to chat"
        visible={actionsOpen && canWrite}
        onClose={() => setActionsOpen(false)}
      >
        {personId && !activityId && <ActionRow icon={<MapPin size={18} color={colors.accent} />} label="Share location" onPress={()=>navigateAfterClose(()=>{sharing.clear();setConfirmLocation(true)})}/>}
        {personId && !activityId && canWrite && (
          <ActionRow
            icon={<Clock3 size={18} color={colors.success} />}
            label="Compare free time"
            onPress={() => navigateAfterClose(() => router.push({ pathname: "/overlap", params: { friendId: personId } }))}
          />
        )}
        <ActionRow
          icon={<Radio size={18} color={colors.accent} />}
          label="Ping"
          onPress={() => {
            const pingSeed = `${seed}-${++intent.current}`;
            navigateAfterClose(() =>
              squadId
                ? router.push({
                    pathname: "/councils",
                    params: { squadId, newPing: "yes", pingSeed },
                  })
                : router.push("/councils"),
            );
          }}
        />
        <ActionRow
          icon={<RadioTower size={18} color={colors.accent} />}
          label="Create Beacon"
          onPress={() =>
            navigateAfterClose(() =>
              squadId
                ? router.push({
                    pathname: "/create",
                    params: { kind: "squad", squadId },
                  })
                : router.push("/create"),
            )
          }
        />
        <ActionRow
          icon={<CalendarDays size={18} color={colors.accent} />}
          label="Plan"
          onPress={() => {
            const planSeed = `${seed}-plan-${++intent.current}`;
            navigateAfterClose(() =>
              router.push({
                pathname: "/plans",
                params: {
                  ...(squadId ? { squadId } : {}),
                  create: "yes",
                  planSeed,
                },
              }),
            );
          }}
        />
      </ChatActions>
    </ChatKeyboardFrame>
  );
}

function ChatActions({
  inline,
  title,
  visible,
  onClose,
  children,
}: React.ComponentProps<typeof Sheet> & { inline: boolean }) {
  if (!inline)
    return (
      <Sheet title={title} visible={visible} onClose={onClose}>
        {children}
      </Sheet>
    );
  if (!visible) return null;
  return (
    <ScrollView
      style={{ flex: 1, minHeight: 0 }}
      contentContainerStyle={{ gap: 8, padding: 12 }}
    >
      <Button title="Back to chat" compact secondary onPress={onClose} />
      {children}
    </ScrollView>
  );
}
