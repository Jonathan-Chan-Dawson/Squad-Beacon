import React, { useState } from "react";
import { View } from "react-native";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { Txt } from "@/src/shared/ui";
import { PlanningResponseCard } from "@/src/features/people/components/PlanningResponseCard";
import { CouncilResponseExtra } from "./CouncilEnhancements";
import { CouncilChoices } from "./CouncilChoices";
import { AvailabilityControls } from "./TimeFinder";
import { submitPlanning } from "./submission";
import { requirePlanningSubmission } from "./planningInteraction";
import { planningPresentation, showsPlanningResolutionList } from "./planningPresentation";
import { PlanningDisclosure } from "./PlanningControls";
import { PlanningResults, SavedPlanningResponse } from "./PlanningResults";
import { PingPreferences } from "./PingPreferences";

type Props = {
  threadId: string;
  onOpen?: () => void;
  showDeadline?: boolean;
  expanded?: boolean;
  compactPing?: boolean;
  compactOptions?: boolean;
  collapseSaved?: boolean;
  showResults?: boolean;
  withResolutionActions?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  onOpenBeaconEditor?: () => void;
  onBeforeRespond?: () => void;
};

export function PlanningResponseControls(props: Props) {
  const { userId } = useBeacon();
  return (
    <PlanningResponseControlsBody
      key={`${userId}:${props.threadId}`}
      {...props}
    />
  );
}

function PlanningResponseControlsBody({
  threadId,
  onOpen = () => {},
  showDeadline = true,
  expanded = true,
  compactPing = false,
  compactOptions = false,
  collapseSaved = false,
  showResults = true,
  withResolutionActions = false,
  onDirtyChange,
  onOpenBeaconEditor,
  onBeforeRespond,
}: Props) {
  const { data, userId, act, getViewerEpoch } = useBeacon();
  const now = useNow();
  const [editVersion, setEditVersion] = useState<string | null>(null);
  const result = userId && planningPresentation(data, userId, threadId, now);
  if (!result) return <Txt muted>This activity is no longer available.</Txt>;
  const { thread, eligible, isCollecting, saved, responses } = result;
  const canEdit =
    isCollecting &&
    eligible &&
    thread.kind !== "draw" &&
    !(thread.kind === "ping" && thread.owner_id === userId);
  const showSaved =
    canEdit && collapseSaved && saved && editVersion !== saved.version;
  const openEditor = () => {
    if (!expanded) onOpen();
    if (saved) setEditVersion(saved.version);
  };
  const selected = responses.find((row) => row.user_id === userId);
  const controls = (
    <View style={{ gap: 8 }}>
      {showSaved ? (
        <SavedPlanningResponse
          label={
            thread.kind === "ping"
              ? `${saved.label} · Response saved`
              : saved.label
          }
          onEdit={openEditor}
        />
      ) : (
        canEdit &&
        (thread.kind === "ping" ? (
          <>
            <PlanningResponseCard
              id={thread.id}
              title={thread.title}
              sourceLabel=""
              deadline={thread.deadline_at}
              showDeadline={false}
              counts={[]}
              onOpen={onOpen}
              embedded
              compact={compactPing}
              kind="ping"
              selected={selected?.response}
              onRespond={async (response) => {
                onBeforeRespond?.();
                requirePlanningSubmission(data, userId, threadId);
                const epoch = getViewerEpoch();
                await submitPlanning(userId, threadId, () =>
                  act("respond_planning_ping", {
                    thread_id: thread.id,
                    response,
                    auto_rsvp:
                      response === "interested" && !!selected?.auto_rsvp,
                    available_after:
                      response === "interested"
                        ? (selected?.available_after ?? null)
                        : null,
                  }),
                );
                if (epoch !== getViewerEpoch()) return false;
                return true;
              }}
            />
            {expanded &&
              selected?.response === "interested" &&
              thread.payload && (
                <PlanningDisclosure
                  title="Availability preferences"
                  keepMounted
                >
                  <PingPreferences
                    threadId={threadId}
                    onBeforeRespond={onBeforeRespond}
                    onDirtyChange={onDirtyChange}
                  />
                </PlanningDisclosure>
              )}
          </>
        ) : thread.kind === "time" ? (
          <>
            <AvailabilityControls
              key={`${thread.slots_revision}:${saved?.version ?? ""}`}
              thread={thread}
              compact={compactOptions}
              expanded={expanded}
              onExpand={onOpen}
              onBeforeRespond={onBeforeRespond}
              onDirtyChange={onDirtyChange}
            />
          </>
        ) : (
          <CouncilChoices
            key={thread.vote_method === "approval" ? saved?.version : undefined}
            threadId={threadId}
            compact={compactOptions}
            expanded={expanded}
            onExpand={onOpen}
            onBeforeRespond={onBeforeRespond}
            onOpenBeaconEditor={onOpenBeaconEditor}
            onDirtyChange={onDirtyChange}
          />
        ))
      )}
      {expanded && isCollecting && (
        <CouncilResponseExtra threadId={thread.id} />
      )}
    </View>
  );
  return showResults ? (
    <PlanningResults
      threadId={threadId}
      showStatus={showDeadline}
      selecting={withResolutionActions && showsPlanningResolutionList(data, thread, userId, now)}
      compact={!expanded && thread.kind !== "draw"}
    >
      {controls}
    </PlanningResults>
  ) : (
    controls
  );
}
