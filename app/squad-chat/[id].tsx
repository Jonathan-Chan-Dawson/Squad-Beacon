import { NotificationMenu } from "@/src/features/messages/NotificationMenu";
import { CommunityAvatar } from "@/src/features/people/components/CommunityAvatar";
import React, { useId, useRef, useState } from "react";
import { CalendarDays, Radio, RadioTower } from "lucide-react-native";
import { ActionRow } from "@/src/shared/ContextMenu";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { GroupChatThread } from "@/src/features/organizations/GroupChatThread";
import { ChatIdentityHeader } from "@/src/features/people/previews/ChatIdentityHeader";
import { activeSquadMembership } from "@/src/features/people/squadProfile";
import { useBeacon } from "@/src/shared/store";
import { BackButton, Sheet, Txt, useTheme } from "@/src/shared/ui";

export default function SquadChatRoute() {
  const { id, ping: requestedPing } = useLocalSearchParams<{
    id?: string;
    ping?: string;
  }>();
  const squadId = Array.isArray(id) ? id[0] : id;
  const focusedPingId = Array.isArray(requestedPing)
    ? requestedPing[0]
    : requestedPing;
  const router = useRouter();
  const { styles, colors } = useTheme();
  const { data, userId } = useBeacon();
  const [composerActionsOpen, setComposerActionsOpen] = useState(false);
  const pingSeed = useId();
  const composerIntent = useRef(0);
  const squad =
    squadId && activeSquadMembership(data, squadId, userId)
      ? data.squads.find((item) => item.id === squadId)
      : undefined;

  function navigateAfterComposerClose(navigate: () => void) {
    setComposerActionsOpen(false);
    setTimeout(navigate, 320);
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.screen}>
      <View style={[styles.content, { flex: 1, minHeight: 0, gap: 8 }]}>
        {squad && squadId ? (
          <>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <BackButton iconOnly />
              <View style={{ flex: 1, minWidth: 0 }}>
                <ChatIdentityHeader
                  name={squad.name}
                  subtitle={`${data.squad_members.filter((member) => member.squad_id === squadId).length} members`}
                  avatar={
                    <CommunityAvatar iconKey={squad.icon_key} size={42} />
                  }
                  accessibilityLabel={`Open Squad profile for ${squad.name}`}
                  onPress={() =>
                    router.push({
                      pathname: "/squad/[id]",
                      params: { id: squadId, fromChat: "yes" },
                    })
                  }
                />
              </View>
              <NotificationMenu compact scope="squad_chat" target={squadId} />
            </View>
            <GroupChatThread
              key={`${userId}:${squadId}`}
              scope="squad"
              squadId={squadId}
              focusedPingId={focusedPingId}
              onMoreActions={() => setComposerActionsOpen(true)}
            />
            <Sheet
              title="Add to Squad chat"
              visible={composerActionsOpen}
              onClose={() => setComposerActionsOpen(false)}
            >
              <ActionRow
                icon={<Radio size={18} color={colors.green} />}
                label="Ping"
                onPress={() => {
                  const seed = `${pingSeed}-${++composerIntent.current}`;
                  navigateAfterComposerClose(() =>
                    router.push({
                      pathname: "/councils",
                      params: { squadId, newPing: "yes", pingSeed: seed },
                    }),
                  );
                }}
              />
              <ActionRow
                icon={<RadioTower size={18} color={colors.green} />}
                label="Create Beacon"
                onPress={() =>
                  navigateAfterComposerClose(() =>
                    router.push({
                      pathname: "/create",
                      params: { kind: "squad", squadId },
                    }),
                  )
                }
              />
              <ActionRow
                icon={<CalendarDays size={18} color={colors.green} />}
                label="Plan"
                onPress={() => {
                  const seed = `${pingSeed}-plan-${++composerIntent.current}`;
                  navigateAfterComposerClose(() =>
                    router.push({
                      pathname: "/plans",
                      params: { squadId, create: "yes", planSeed: seed },
                    }),
                  );
                }}
              />
            </Sheet>
          </>
        ) : (
          <>
            <BackButton />
            <Txt muted>Only current Squad members can open this chat.</Txt>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
