import { router } from "expo-router";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { Dices, ListChecks, MapPin, Vote } from "lucide-react-native";
import { resolveMapContext } from "@/src/features/maps/contextFilters";
import { useBeacon } from "@/src/shared/store";
import { Button, IconButton, Sheet, Txt, useTheme } from "@/src/shared/ui";
import { useNow } from "@/src/shared/useNow";
import { PlanningLink } from "./PlanningControls";
import { planningInteraction } from "./planningInteraction";

export function ShowPlanningOnMap({ threadId, onShow }: {
  threadId: string;
  onShow?: (id: string) => void;
}) {
  const { data, userId } = useBeacon();
  const context = resolveMapContext(data, userId, { kind: "thread", id: threadId });
  if (!context?.points.length) return null;
  return (
    <PlanningLink
      title="Show on Map"
      onPress={() => onShow
        ? onShow(threadId)
        : router.push({ pathname: "/", params: { mapThread: threadId } })}
    />
  );
}

export function PlanningChoicesButton({ threadId, onShow, focused = false }: {
  threadId: string;
  onShow?: (id: string) => void;
  focused?: boolean;
}) {
  const { data, userId, viewerEpoch } = useBeacon();
  const { colors, styles, tokens } = useTheme();
  const now = useNow();
  const viewerKey = `${userId}:${viewerEpoch}:${threadId}`;
  const [openKey, setOpenKey] = useState<string | null>(null);
  const state = planningInteraction(data, userId, threadId, now);
  if (!state || (state.thread.kind !== "vote" && state.thread.kind !== "draw")) return null;
  const { thread, options } = state;
  const open = openKey === viewerKey;
  const DecisionIcon = thread.kind === "vote" ? Vote : Dices;
  const context = open ? resolveMapContext(data, userId, { kind: "thread", id: threadId }) : null;
  const mapped = new Set(context?.points.map((point) => point.id));
  const headerInk = colors.onSecondaryContainer;

  return <>
    {focused ? <IconButton label="Choices" onPress={() => setOpenKey(viewerKey)}>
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 13, borderRadius: 18, overflow: "hidden", backgroundColor: colors.secondaryContainer }}>
          <View pointerEvents="none" aria-hidden style={{ position: "absolute", width: 118, height: 118, borderRadius: 59, borderWidth: 1, borderColor: headerInk + "25", right: -37, top: -47 }} />
          <View style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: headerInk + "35", alignItems: "center", justifyContent: "center" }}>
            <DecisionIcon size={21} color={headerInk} aria-hidden />
          </View>
          <Text style={[styles.h2, { color: headerInk, flex: 1 }]}>{thread.title}</Text>
        </View>
        {!options.length ? <Txt muted>No eligible choices to show.</Txt> : (
          <View style={{ borderRadius: 16, paddingHorizontal: 11, backgroundColor: colors.surfaceRaised }}>
            {options.map((option, index) => {
              const token = tokens.categories[option.payload.category] ?? tokens.categories.Other;
              const Icon = token.icon;
              const onMap = mapped.has(option.activity_id ? `beacon:${option.activity_id}` : `proposal:${option.id}`);
              return <View key={option.id} style={{ minHeight: 52, flexDirection: "row", alignItems: "center", paddingVertical: 8, gap: 10,
                borderBottomWidth: index < options.length - 1 ? 1 : 0, borderColor: colors.line }}>
                <View style={{ width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 17, backgroundColor: colors.surface }}>
                  <Icon size={18} color={token.color} aria-hidden />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.label}>{option.payload.title}</Text>
                  {option.id === thread.winner_proposal_id && <Txt muted>Selected</Txt>}
                </View>
                {onMap && <MapPin accessibilityLabel="Has a Map location" size={16} color={colors.muted} />}
              </View>;
            })}
          </View>
        )}
      </View>
    </Sheet>}
  </>;
}
