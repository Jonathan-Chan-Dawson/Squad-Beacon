import { NotificationMenu } from "@/src/features/messages/NotificationMenu";
import { PlanningResults } from "./PlanningResults";
import { planningPhase, showsPlanningResolutionList } from "./planningPresentation";
import { PlanningDisclosure } from "./PlanningControls";
import { connectedPlanningEnabled } from "./connected";
import {CouncilEnhancements} from "./CouncilEnhancements";
import {CouncilProposalReview} from "./CouncilChoices";
import { ConnectedPlanningActions, OrganizerMessageEditor, LinkedPlanningBeacon } from "./ConnectedPlanningActions";
import { canOpenSquadPing } from "@/src/features/people/communication";
import { ConfirmDialog } from "@/src/shared/Dialogs";
import { useBeacon } from "@/src/shared/store";
import { Action, Button, Empty, Screen, Txt, useTheme } from "@/src/shared/ui";
import { useNow } from "@/src/shared/useNow";
import { router, useLocalSearchParams } from "expo-router";
import {
  Check,
  SlidersHorizontal,
} from "lucide-react-native";
import React, { useState } from "react";
import { Text, View } from "react-native";
import {
  canManagePlanningThread,
  canReadPlanningThread,
  canRespondToPlanningThread,
  normalizePlanningData,
  validateCouncilProposal,
  visiblePlanningProposals,
} from "./domain";
import { PlanningResponseControls } from "./PlanningResponseControls";
import { PlanningDetailMenu } from "./ShowPlanningOnMap";
import { PlanningTypeIcon, planningCreationModes } from "./PlanningKindSelector";
import { ProposalEditor } from "./ProposalEditor";
import type { BeaconDraft, PlanningProposal } from "./types";
const dateLabel = (value: string) =>
  new Date(value).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export default function PlanningDetailScreen({
  threadId,
  embedded = false,
  onShowSuggested,
}: {
  threadId?: string;
  embedded?: boolean;
  onShowSuggested?: (id: string) => void;
} = {}) {
  const params = useLocalSearchParams<{ id: string }>();
  const id = threadId ?? params.id;
  const { data, userId, act, getViewerEpoch } = useBeacon();
  const { colors, styles, semanticColors } = useTheme();
  const now = useNow();
  const planning = normalizePlanningData(data);
  const thread = planning.planning_threads.find((item) => item.id === id);
  const [proposalOpen, setProposalOpen] = useState(false);
  const [replaceConfirm, setReplaceConfirm] = useState(false);

  const accessible =
    !!userId &&
    data.viewer_id === userId &&
    !!thread &&
    canReadPlanningThread(data, thread, userId);
  const manages =
    !!thread && accessible && canManagePlanningThread(thread, userId ?? "");
  const proposals = thread
    ? visiblePlanningProposals(
        data,
        planning.planning_proposals,
        thread.id,
        userId ?? "",
      ).filter((proposal) =>
        canReadPlanningThread(data, thread, proposal.author_id),
      )
    : [];
  const canRespond =
    !!thread && canRespondToPlanningThread(data, thread, userId ?? "", now);
  const currentActivity = data.activities.find(
    (activity) => activity.id === thread?.materialized_activity_id,
  );
  const nextOptions = proposals.filter(
    (proposal) =>
      proposal.approved &&
      proposal.disqualified_at == null &&
      proposal.activity_id == null &&
      Date.parse(proposal.payload.starts_at) > now,
  );
  const replacementAvailable =
    thread?.status === "resolved" &&
    !!currentActivity &&
    currentActivity.status === "scheduled" &&
    Date.parse(currentActivity.starts_at) > now &&
    nextOptions.length > 0;
  async function saveProposal(payload: BeaconDraft) {
    if (!thread || !userId || !accessible || !canRespondToPlanningThread(data, thread, userId))
      throw new Error("This planning thread is unavailable.");
    const epoch = getViewerEpoch();
    validateCouncilProposal(thread, payload, now);
    await act("add_council_proposal", {
      thread_id: thread.id,
      payload,
      expected_actor_id: userId,
    });
    if (epoch === getViewerEpoch()) setProposalOpen(false);
  }

  function proposalCard(proposal: PlanningProposal, decision: NonNullable<typeof thread>) {
    const canReview = manages && planningPhase(decision, now) === "collecting";
    const author = data.profiles.find(
      (person) => person.id === proposal.author_id,
    );
    return (
      <View key={proposal.id} style={styles.card}>
        <View style={styles.between}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.h2}>{proposal.payload.title}</Text>
            <Text style={styles.muted}>
              {proposal.payload.category} ·{" "}
              {proposal.payload.flexible_time ? "Flexible time" : dateLabel(proposal.payload.starts_at)}
            </Text>
            <Text style={styles.muted}>
              Suggested by {author?.name ?? "A member"}
            </Text>
          </View>
          {proposal.approved && proposal.disqualified_at == null ? (
            <Check color={colors.green} size={18} />
          ) : null}
        </View>
        {proposal.payload.description ? (
          <Txt muted>{proposal.payload.description}</Txt>
        ) : null}
        {proposal.payload.label || proposal.payload.latitude != null ? (
          <Txt muted>
            {proposal.payload.label || "Pinned meeting place"}
            {proposal.payload.latitude != null &&
            proposal.payload.longitude != null
              ? ` · ${proposal.payload.latitude.toFixed(3)}, ${proposal.payload.longitude.toFixed(3)}`
              : ""}
          </Txt>
        ) : null}
        <Text style={styles.label}>
          {proposal.disqualified_at
            ? "REPLACED"
            : proposal.approved
              ? "APPROVED"
              : "WAITING FOR APPROVAL"}
        </Text>
        {canReview && proposal.disqualified_at == null && (
          <Action
            title={proposal.approved ? "Unapprove option" : "Approve option"}
            secondary={proposal.approved}
            run={() =>
              act("approve_council_proposal", {
                thread_id: thread.id,
                proposal_id: proposal.id,
                approved: !proposal.approved,
              })
            }
          />
        )}
      </View>
    );
  }

  if (!thread || !accessible)
    return (
      <PlanningFrame
        embedded={embedded}
        title="Planning decision"
        eyebrow="PING, VOTE, OR DRAW"
      >
        <Empty
          title="This planning thread isn’t available."
          body="It may have closed or no longer be shared with you."
        />
      </PlanningFrame>
    );

  const mode = planningCreationModes.find(({ kind }) => kind === thread.kind)!;
  const hasChoices = thread.kind === "vote" || thread.kind === "draw";
  const phase = planningPhase(thread, now);
  const collecting = phase === "collecting";
  const openBeaconEditor = () => router.push({
    pathname: "/create",
    params: { threadId: thread.id, editor: "yes" },
  });
  const connected = thread.kind === "time" || thread.resolution_policy === "explicit";
  const connectedActions = connectedPlanningEnabled(data);
  const selecting = showsPlanningResolutionList(data, thread, userId, now);
  const privateProposals = proposals.filter(proposal => !proposal.approved && proposal.author_id === userId);
  const groupOrganizerTools = connected && connectedActions && manages;
  const councilTools = <CouncilEnhancements key={thread.id} threadId={thread.id} />;
  const canConvertLegacyPing = !connected && thread.kind === "ping" &&
    thread.owner_id === userId && thread.status === "open" && (collecting || phase === "awaiting");
  const convertLegacyPing = <Action
    title="Create a Beacon from this Ping"
    run={async () => {
      const result = await act("convert_planning_ping", { thread_id: thread.id });
      if (typeof result.activity_id === "string")
        router.push({ pathname: "/activity/[id]", params: { id: result.activity_id } });
    }}
  />;
  const proposedBeacon = !connected && thread.kind === "ping" && thread.payload && phase !== "materialized" && (
    <PlanningDisclosure title="Proposed Beacon">
      <Txt>{thread.payload.title}</Txt>
      <Txt muted>{thread.payload.category} · {thread.payload.flexible_time ? "Flexible time" : dateLabel(thread.payload.starts_at)}</Txt>
      {!!thread.payload.label && <Txt muted>{thread.payload.label}</Txt>}
    </PlanningDisclosure>
  );

  return (
    <PlanningFrame
      embedded={embedded}
      title={thread.title}
      eyebrow={mode.label}
      icon={<PlanningTypeIcon kind={thread.kind} size={37} />}
      headerAction={
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {phase !== "materialized" && <NotificationMenu compact key={thread.id} scope="planning" target={thread.id} />}
          <PlanningDetailMenu thread={thread} manages={manages} onShow={onShowSuggested} />
        </View>
      }
    >
      {phase === "materialized" && (connected
        ? <ConnectedPlanningActions thread={thread} organizerTools={groupOrganizerTools ? councilTools : undefined} />
        : <LinkedPlanningBeacon thread={thread} showFeature />)}
      <PlanningResults threadId={thread.id} selecting={selecting}>
        {phase !== "materialized" && thread.body && <Txt>{thread.body}</Txt>}
        {collecting && (
          <PlanningResponseControls
            threadId={thread.id}
            compactOptions
            collapseSaved={embedded}
            showResults={false}
            onOpenBeaconEditor={openBeaconEditor}
          />
        )}
      </PlanningResults>
      {!collecting && phase !== "materialized" && connected && <ConnectedPlanningActions thread={thread} organizerTools={groupOrganizerTools ? councilTools : undefined} />}
      {phase === "awaiting" && !connected && hasChoices && manages && thread.status === "open" && (
        <Action
          title={thread.kind === "vote" ? "Resolve vote" : "Run Draw"}
          run={() => act("resolve_planning_thread", { thread_id: thread.id })}
        />
      )}
      {canConvertLegacyPing && !collecting && convertLegacyPing}
      {collecting && thread.kind === "draw" && canRespond && (
        <Button compact secondary title="Suggest an option" onPress={() => setProposalOpen(true)} />
      )}
      {collecting && connected && <ConnectedPlanningActions thread={thread} organizerTools={groupOrganizerTools ? councilTools : undefined} />}
      {manages && !groupOrganizerTools && (phase !== "materialized" || replacementAvailable) && (
        <PlanningDisclosure title="Manage" keepMounted icon={<SlidersHorizontal size={17} color={semanticColors.textSecondary} />}>
          {canConvertLegacyPing && collecting && convertLegacyPing}
          {proposedBeacon}
          {!connected && hasChoices && collecting && proposals.map(proposal => proposalCard(proposal, thread))}
          {connected && !connectedActions && hasChoices && collecting && <CouncilProposalReview thread={thread} />}
          {!connected && phase === "materialized" && replacementAvailable && (
            <PlanningDisclosure title="Beacon history & replacement">
              <Button title="Replace with next option" secondary onPress={() => setReplaceConfirm(true)} />
            </PlanningDisclosure>
          )}
          {phase !== "materialized" && <OrganizerMessageEditor key={`${userId}:${thread.id}`} thread={thread} />}
          {phase !== "materialized" && councilTools}
        </PlanningDisclosure>
      )}
      {!manages && proposedBeacon}
      {!connected && !manages && privateProposals.length > 0 && (
        <PlanningDisclosure title="Your suggestions">
          {privateProposals.map(proposal => proposalCard(proposal, thread))}
        </PlanningDisclosure>
      )}
      {!manages && phase !== "materialized" && councilTools}
      {canOpenSquadPing(data, thread, userId) && (
        <Button compact secondary title="Open Squad chat" onPress={() => router.push({
          pathname: "/squad-chat/[id]",
          params: { id: thread.audience_id!, ping: thread.id },
        })} />
      )}
      {!manages && phase !== "materialized" && <OrganizerMessageEditor key={`${userId}:${thread.id}`} thread={thread} />}
      <ProposalEditor
        key={`${userId}:${thread.id}`}
        inline={embedded}
        thread={thread}
        visible={proposalOpen && collecting && canRespond}
        onClose={() => setProposalOpen(false)}
        onSave={saveProposal}
        onOpenBeaconEditor={openBeaconEditor}
      />
      <ConfirmDialog
        title="Replace the selected beacon?"
        visible={replaceConfirm}
        onClose={() => setReplaceConfirm(false)}
        onConfirm={async () => {
          const result = await act("replace_council_winner", {
            thread_id: thread.id,
            expected_winner_proposal_id: thread.winner_proposal_id,
            confirm_cancel_previous: true,
          });
          setReplaceConfirm(false);
          if (typeof result.activity_id === "string")
            router.push({
              pathname: "/activity/[id]",
              params: { id: result.activity_id },
            });
        }}
        confirmLabel={"Confirm replacement"}
        cancelLabel={"Cancel"}
        closeOnConfirm={false}
        destructive
      >
        <Txt>
          This will cancel the current scheduled beacon and create the next
          eligible option. Existing RSVP records stay on the cancelled beacon,
          and its attendees will be notified.
        </Txt>
      </ConfirmDialog>
    </PlanningFrame>
  );
}

function PlanningFrame({
  embedded, title, eyebrow, icon, headerAction, children,
}: React.ComponentProps<typeof Screen> & { embedded: boolean; icon?: React.ReactNode }) {
  const { styles, semanticColors } = useTheme();
  const heading = <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
    {embedded && <Txt muted>{eyebrow}</Txt>}
    <Text accessibilityRole="header" style={[styles.h2, { fontSize: 23, lineHeight: 29, color: semanticColors.textPrimary }]}>{title}</Text>
  </View>;
  const identity = <View style={{ flexDirection: "row", alignItems: "center", gap: 11, minWidth: 0 }}>
    {icon}
    {heading}
    {embedded && headerAction}
  </View>;
  return embedded ? (
    <View style={{ gap: 14 }}>{identity}{children}</View>
  ) : (
    <Screen title={eyebrow} eyebrow="" compactHeader compactTitleStart headerAction={headerAction}>
      {identity}
      {children}
    </Screen>
  );
}
