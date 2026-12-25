import { RowChevron } from "@/src/shared/RowChevron";
import { connectedPlanningEnabled } from "./connected";
import { PlanningDisclosure, PlanningLink } from "./PlanningControls";
import { CouncilProposalReview } from "./CouncilChoices";
import {
  ConnectedPlanningActions,
  OrganizerMessageEditor,
} from "./ConnectedPlanningActions";
import React, { useEffect, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { useReducedMotion } from "@/src/shared/design-system";
import {
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react-native";
import { router } from "expo-router";
import { Action, Txt, useTheme } from "@/src/shared/ui";
import { useBeacon } from "@/src/shared/store";
import { PlanningResults } from "./PlanningResults";
import { planningPhase, showsPlanningResolutionList } from "./planningPresentation";
import { PlanningResponseControls } from "./PlanningResponseControls";
import { PlanningDetailMenu } from "./ShowPlanningOnMap";
import { planningKindLabels } from "./planningLabels";
import { planningDestination, type planningInbox } from "./inbox";
import { canOpenSquadPing } from "@/src/features/people/communication";
import { PlanningTypeIcon } from "./PlanningKindSelector";
import { NotificationMenu } from "@/src/features/messages/NotificationMenu";

type Decision = ReturnType<typeof planningInbox>[number];
export function DecisionRow({
  item,
  now,
  expanded,
  onExpand,
  onBeforeRespond,
}: {
  item: Decision;
  now: number;
  expanded: boolean;
  onExpand: () => void;
  onBeforeRespond: () => void;
}) {
  const { styles, colors, semanticColors } = useTheme();
  const reduceMotion = useReducedMotion();
  const [reveal] = useState(() => new Animated.Value(expanded ? 1 : 0));
  const previousExpanded = React.useRef(expanded);
  useEffect(() => {
    if (previousExpanded.current === expanded) {
      reveal.setValue(expanded ? 1 : 0);
      return;
    }
    previousExpanded.current = expanded;
    Animated.timing(reveal, {
      toValue: expanded ? 1 : 0,
      duration: reduceMotion ? 0 : 160,
      useNativeDriver: false,
    }).start();
    return () => reveal.stopAnimation();
  }, [expanded, reduceMotion, reveal]);
  const { data, userId, act, getViewerEpoch } = useBeacon();
  const { thread, manages, eligible } = item;
  const [dirty, setDirty] = useState(false);
  const [visited, setVisited] = useState(expanded);
  if (expanded && !visited) setVisited(true);
  const phase = planningPhase(thread, now);
  const kindLabel = planningKindLabels[thread.kind];
  const creator = data.profiles.find((row) => row.id === thread.owner_id)?.name;
  const audience =
    thread.audience === "squad"
      ? data.squads.find((row) => row.id === thread.audience_id)?.name
      : thread.audience === "organization"
        ? data.organizations.find((row) => row.id === thread.audience_id)?.name
        : thread.audience;
  const manage = () => router.push(planningDestination(thread.id, "manage"));
  const fullDecision = <PlanningLink title="Open full decision" onPress={manage} />;
  async function organizerAction(
    action: string,
    payload: Record<string, unknown>,
  ) {
    const epoch = getViewerEpoch();
    await act(action, payload);
    if (epoch !== getViewerEpoch()) throw new Error("Your account changed.");
  }
  return (
    <Animated.View
      testID={`decision-row-${thread.id}`}
      style={{
        paddingVertical: 10,
        paddingHorizontal: 12,
        gap: 8,
        borderRadius: 12,
        marginVertical: 2,
        borderWidth: 1,
        borderColor: semanticColors.border,
        backgroundColor: semanticColors.surface,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${thread.title}`}
          accessibilityHint={`${kindLabel}. Expand to view details and available actions.`}
          accessibilityState={{ expanded }}
          aria-expanded={expanded}
          onPress={onExpand}
          style={{
            minHeight: 44,
            flex: 1,
            minWidth: 0,
            paddingVertical: 4,
            flexDirection: "row",
            gap: 10,
            alignItems: "center",
          }}
        >
          <PlanningTypeIcon kind={thread.kind} />
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text style={[styles.body, { fontWeight: "700", fontSize: 15, lineHeight: 21 }]}>
              {thread.title}
            </Text>
            <Text style={[styles.muted, { fontSize: 12, lineHeight: 18 }]}>
              {[kindLabel, creator, audience].filter(Boolean).join(" · ")}
            </Text>
          </View>
          {expanded ? (
            <ChevronDown size={18} color={colors.muted} />
          ) : (
            <RowChevron color={colors.muted} />
          )}
        </Pressable>
        {expanded && phase !== "materialized" && <NotificationMenu scope="planning" target={thread.id} compact />}
        {expanded && <PlanningDetailMenu thread={thread} manages={manages} />}
      </View>
      {phase === "materialized" && (
        <ConnectedPlanningActions thread={thread} onBeforeAction={onBeforeRespond} showSecondary={expanded} compactBeacon={!expanded} organizerTools={fullDecision} />
      )}
      <PlanningResults threadId={thread.id} compact={!expanded && phase !== "materialized"}
        selecting={showsPlanningResolutionList(data, thread, userId, now)}>
      {phase === "collecting" && (
        <PlanningResponseControls
          threadId={thread.id}
          showResults={false}
          compactPing
          compactOptions
          collapseSaved
          expanded={expanded || dirty}
          onDirtyChange={setDirty}
          onBeforeRespond={onBeforeRespond}
          onOpen={onExpand}
          onOpenBeaconEditor={() =>
            router.push({
              pathname: "/create",
              params: { threadId: thread.id, editor: "yes" },
            })
          }
        />
      )}
      </PlanningResults>
      {phase !== "collecting" && phase !== "materialized" && (
        <ConnectedPlanningActions thread={thread} onBeforeAction={onBeforeRespond} showSecondary={expanded} organizerTools={fullDecision} />
      )}
      {visited ? (
        <Animated.View style={{ display: expanded ? "flex" : "none", gap: 8, opacity: reveal, marginTop: 4 }}>
          {thread.body ? <Txt>{thread.body}</Txt> : null}
          {canOpenSquadPing(data, thread, userId) && (
            <PlanningLink
              title="Open Squad chat"
              onPress={() =>
                router.push({
                  pathname: "/squad-chat/[id]",
                  params: { id: thread.audience_id!, ping: thread.id },
                })
              }
            />
          )}
          {thread.payload &&
          thread.kind === "ping" &&
          !thread.materialized_activity_id ? (
            <>
              {thread.payload.title !== thread.title && (
                <Txt>{thread.payload.title}</Txt>
              )}
              <Txt muted>
                {thread.payload.flexible_time ? "Flexible time" : new Date(thread.payload.starts_at).toLocaleString()}
                {thread.payload.label ? ` · ${thread.payload.label}` : ""}
              </Txt>
            </>
          ) : null}
          {phase === "collecting" && (
            <ConnectedPlanningActions
              thread={thread}
              onBeforeAction={onBeforeRespond}
              organizerTools={fullDecision}
            />
          )}
          {phase === "collecting" && manages && item.actionable &&
            !connectedPlanningEnabled(data) && (thread.kind === "vote" || thread.kind === "draw") && (
              <PlanningDisclosure title="Manage" keepMounted icon={<SlidersHorizontal size={17} color={semanticColors.textSecondary} />}>
                <CouncilProposalReview thread={thread} onBeforeAction={onBeforeRespond} />
              </PlanningDisclosure>
            )}
          {phase !== "materialized" && (!manages || !connectedPlanningEnabled(data)) && <OrganizerMessageEditor
            key={`${userId}:${thread.id}`}
            thread={thread}
          />}

          {manages &&
          phase === "awaiting" &&
          thread.status === "open" &&
          Date.parse(thread.deadline_at) <= now &&
          thread.kind !== "ping" &&
          thread.kind !== "time" &&
          !connectedPlanningEnabled(data) &&
          thread.resolution_policy !== "explicit" &&
          item.options.length ? (
            <Action
              title={
                thread.kind === "draw" ? "Draw an activity" : "Resolve vote"
              }
              run={() =>
                organizerAction("resolve_planning_thread", {
                  thread_id: thread.id,
                })
              }
            />
          ) : null}
          {manages && !connectedPlanningEnabled(data) ? (
            <PlanningLink title="Manage decision" onPress={manage} />
          ) : null}
          {!manages && thread.kind !== "ping" && !eligible ? (
            <PlanningLink title="View decision details" onPress={manage} />
          ) : null}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
