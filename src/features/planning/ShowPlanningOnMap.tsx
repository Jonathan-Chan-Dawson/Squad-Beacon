import { router } from "expo-router";
import React, { useRef, useState } from "react";
import { Text, View } from "react-native";
import { Check, ListChecks, MapPin, MoreHorizontal, Share2 } from "lucide-react-native";
import { resolveMapContext } from "@/src/features/maps/contextFilters";
import { useBeacon } from "@/src/shared/store";
import { Button, IconButton, Sheet, Txt, useTheme } from "@/src/shared/ui";
import { useNow } from "@/src/shared/useNow";
import { PlanningOptionIcon } from "./PlanningControls";
import { planningInteraction } from "./planningInteraction";
import { ActionRow, ContextMenu } from "@/src/shared/ContextMenu";
import { GuestShareSheet } from "@/src/features/sharing/GuestShareSheet";
import { guestSharingOrigin } from "@/src/features/sharing/guestTransport";
import type { PlanningThread } from "./types";

export function PlanningChoicesButton({ threadId, onShow, focused = false, renderTrigger }: {
  threadId: string;
  onShow?: (id: string) => void;
  focused?: boolean;
  renderTrigger?: (openChoices?: () => void) => React.ReactNode;
}) {
  const { data, userId, viewerEpoch } = useBeacon();
  const { colors, styles } = useTheme();
  const now = useNow();
  const viewerKey = `${userId}:${viewerEpoch}:${threadId}`;
  const [openKey, setOpenKey] = useState<string | null>(null);
  const state = planningInteraction(data, userId, threadId, now);
  if (!state || (state.thread.kind !== "vote" && state.thread.kind !== "draw") || !state.options.length)
    return renderTrigger?.() ?? null;
  const { thread, options } = state;
  const open = openKey === viewerKey;
  const context = open ? resolveMapContext(data, userId, { kind: "thread", id: threadId }) : null;
  const mapped = new Set(context?.points.map((point) => point.id));
  const headerInk = colors.onSecondaryContainer;

  return <>
    {renderTrigger ? renderTrigger(() => setOpenKey(viewerKey)) : focused ? <IconButton label="Choices" onPress={() => setOpenKey(viewerKey)}>
      <ListChecks size={17} color={headerInk} />
    </IconButton> : <Button compact secondary title="Choices" icon={<ListChecks size={16} color={colors.primary} />}
      onPress={() => setOpenKey(viewerKey)} />}
    {open && <Sheet title={thread.kind === "vote" ? "Vote choices" : "Draw choices"}
      visible onClose={() => setOpenKey(null)} maxWidth={420}
      footer={!focused && !!context?.points.length ? <Button title="Show on Map"
          icon={<MapPin size={17} color={colors.onPrimary} />}
          onPress={() => {
            setOpenKey(null);
            if (onShow) onShow(threadId);
            else router.push({ pathname: "/", params: { mapThread: threadId } });
          }} /> : undefined}>
      <View style={{ gap: 12 }}>
        <Text style={[styles.body, { fontWeight: "600" }]}>{thread.title}</Text>
        <View style={{ paddingHorizontal: 2 }}>
            {options.map((option, index) => {
              const onMap = mapped.has(option.activity_id ? `beacon:${option.activity_id}` : `proposal:${option.id}`);
              return <View key={option.id} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", paddingVertical: 8, gap: 10,
                borderBottomWidth: index < options.length - 1 ? 1 : 0, borderColor: colors.line }}>
                <PlanningOptionIcon category={option.payload.category} size={25} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.body, { fontWeight: "600" }]}>{option.payload.title}</Text>
                  {option.id === thread.winner_proposal_id && <Txt muted>Selected</Txt>}
                </View>
                {onMap && <MapPin accessibilityLabel="Has a Map location" size={16} color={colors.muted} />}
                {option.id === thread.winner_proposal_id && <Check size={17} color={colors.green} aria-hidden />}
              </View>;
            })}
        </View>
      </View>
    </Sheet>}
  </>;
}


export function PlanningDetailMenu({ thread, manages, onShow }: {
  thread: PlanningThread;
  manages: boolean;
  onShow?: (id: string) => void;
}) {
  const { data, userId, viewerEpoch } = useBeacon();
  const { colors } = useTheme();
  const key = `${userId}:${viewerEpoch}:${thread.id}`;
  const anchor = useRef<View>(null);
  const [menuKey, setMenuKey] = useState<string>();
  const [shareKey, setShareKey] = useState<string>();
  const canMap = !!resolveMapContext(data, userId, { kind: "thread", id: thread.id })?.points.length;
  const canShare = manages && !!data.capabilities?.guest_planning && !!guestSharingOrigin();
  const hasChoices = !thread.materialized_activity_id && (thread.kind === "vote" || thread.kind === "draw");
  if (!canMap && !canShare && !hasChoices) return null;

  const menu = (openChoices?: () => void) => (canMap || canShare || openChoices) ? (
    <>
      <View ref={anchor} collapsable={false}>
        <IconButton label="Decision actions" onPress={() => setMenuKey(key)}>
          <MoreHorizontal size={20} color={colors.textPrimary} />
        </IconButton>
      </View>
      <ContextMenu anchorRef={anchor} visible={menuKey === key} title="Decision actions" mode="dropdown"
        onClose={() => setMenuKey(undefined)}>
        {openChoices && <ActionRow label="Choices" icon={<ListChecks size={17} color={colors.muted} />}
          onPress={() => { setMenuKey(undefined); openChoices(); }} />}
        {canMap && <ActionRow label="Show on Map" icon={<MapPin size={17} color={colors.muted} />}
          onPress={() => {
            setMenuKey(undefined);
            if (onShow) onShow(thread.id);
            else router.push({ pathname: "/", params: { mapThread: thread.id } });
          }} />}
        {canShare && <ActionRow label="Share invitation" icon={<Share2 size={17} color={colors.muted} />}
          onPress={() => { setMenuKey(undefined); setShareKey(key); }} />}
      </ContextMenu>
    </>
  ) : null;
  return <>
    {hasChoices ? <PlanningChoicesButton threadId={thread.id} onShow={onShow} renderTrigger={menu} /> : menu()}
    {canShare && <GuestShareSheet visible={shareKey === key} onClose={() => setShareKey(undefined)}
      kind="decision" target={thread.id} title={thread.title} readOnly={thread.kind === "draw"} />}
  </>;
}
