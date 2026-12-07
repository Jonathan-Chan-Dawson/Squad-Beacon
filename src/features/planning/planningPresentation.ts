import type { Data } from "@/src/shared/types";
import { canViewProfile } from "@/src/features/profile/privacy";
import { activeSlots, availabilitySummary, connectedPlanningEnabled } from "./connected";
import { canManagePlanningThread, canReadPlanningThread } from "./domain";
import {
  eligiblePlanningOptions,
  planningInteraction,
  planningPeopleBlocked,
} from "./planningInteraction";
import type { PlanningThread } from "./types";

export function planningPhase(
  thread: PlanningThread,
  now: number,
): keyof typeof planningPhaseLabel {
  if (thread.materialized_activity_id) return "materialized";
  if (thread.continuation_closed_at || thread.not_organized_at) return "closed";
  if (thread.status !== "open") return thread.status;
  if (thread.selected_slot_id || thread.winner_proposal_id) return "resolved";
  if (thread.finalized_at || Date.parse(thread.deadline_at) <= now)
    return "awaiting";
  return "collecting";
}

export const planningPhaseLabel = {
  materialized: "Beacon created",
  closed: "Closed without a Beacon",
  cancelled: "Cancelled",
  expired: "Expired",
  no_options: "No eligible options",
  resolved: "Decision made",
  awaiting: "Responses closed · Awaiting organizer",
  collecting: "Collecting responses",
};

export function showsPlanningResolutionList(data: Data, thread: PlanningThread, viewer: string | null, now: number) {
  if (!viewer || !connectedPlanningEnabled(data) || thread.status !== "open") return false;
  const phase = planningPhase(thread, now);
  const manages = canManagePlanningThread(thread, viewer);
  if (thread.kind === "time") return manages && (phase === "collecting" || phase === "awaiting");
  return thread.kind === "vote" && phase === "awaiting" && Date.parse(thread.deadline_at) <= now &&
    (manages || !!data.planning_claims?.some((claim) =>
      claim.thread_id === thread.id && claim.user_id === viewer && Date.parse(claim.expires_at) > now,
    ));
}

export function planningInterestedProfiles(data: Data, viewer: string | null, responses: import("./types").PlanningPingResponse[]) {
  if (!viewer || data.viewer_id !== viewer) return [];
  const interested = new Set(responses.filter((row) => row.response === "interested" && row.user_id !== viewer).map((row) => row.user_id));
  return data.profiles.filter((profile) => interested.has(profile.id) && canViewProfile(data, profile, viewer)).slice(0, 3);
}

export const pingResponseLabels = {
  interested: "Interested",
  maybe: "Maybe",
  pass: "Pass",
};

export function planningStatusText(thread: PlanningThread, phase: ReturnType<typeof planningPhase>) {
  if (phase !== "collecting") return planningPhaseLabel[phase];
  const deadline = new Date(thread.deadline_at);
  return Number.isFinite(deadline.getTime())
    ? `Closes ${deadline.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`
    : planningPhaseLabel.collecting;
}

export function planningPresentation(
  data: Data,
  viewer: string,
  threadId: string,
  now: number,
) {
  const interaction = planningInteraction(data, viewer, threadId, now);
  if (!interaction) return null;
  const { thread, responses } = interaction;
  const phase = planningPhase(thread, now);
  const isCollecting = phase === "collecting";
  const readablePerson = (id: string) =>
    canReadPlanningThread(data, thread, id) &&
    !planningPeopleBlocked(data, viewer, id);
  const ping = responses.find((row) => row.user_id === viewer);
  const availabilitySlots =
    thread.kind === "time" ? activeSlots(data, threadId) : [];
  const availability =
    thread.kind === "time"
      ? (data.planning_availability ?? []).filter(
          (row) =>
            row.thread_id === threadId &&
            readablePerson(row.user_id) &&
            (row.none_work ||
              availabilitySlots.some(
                (slot) => row.answers[slot.id] !== undefined,
              )),
        )
      : [];
  const myAvailability = availability.find((row) => row.user_id === viewer);
  const ballots =
    thread.kind === "vote"
      ? (data.planning_approval_ballots ?? []).filter(
          (row) => row.thread_id === threadId && readablePerson(row.user_id),
        )
      : [];
  const ballot = ballots.find((row) => row.user_id === viewer);
  const votes =
    thread.kind === "vote"
      ? data.planning_votes.filter(
          (row) => row.thread_id === threadId && readablePerson(row.user_id),
        )
      : [];
  const vote = (isCollecting ? interaction.votes : votes).find(
    (row) => row.user_id === viewer,
  );
  const approval = thread.vote_method === "approval";
  const currentBallotChoices =
    ballot?.proposal_ids.filter(
      (id) =>
        !isCollecting || interaction.options.some((option) => option.id === id),
    ) ?? [];
  const currentAvailability =
    myAvailability &&
    (!isCollecting ||
      myAvailability.slots_revision === (thread.slots_revision ?? 1));
  const saved =
    thread.kind === "ping" && ping
      ? { label: pingResponseLabels[ping.response], version: ping.response }
      : currentAvailability
        ? {
            label: myAvailability.none_work
              ? "None work for me"
              : "Availability saved",
            version: myAvailability.updated_at,
          }
        : thread.kind === "vote" &&
            approval &&
            ballot &&
            (ballot.none_work || currentBallotChoices.length > 0)
          ? {
              label: ballot.none_work
                ? "None work for me"
                : `${currentBallotChoices.length} ${currentBallotChoices.length === 1 ? "choice" : "choices"} saved`,
              version: ballot.updated_at,
            }
          : thread.kind === "vote" && !approval && vote
            ? {
                label: "Vote saved",
                version: `${vote.proposal_id}:${vote.updated_at ?? vote.created_at}`,
              }
            : null;
  const options =
    thread.kind === "draw" || thread.kind === "vote"
      ? isCollecting
        ? interaction.options
        : eligiblePlanningOptions(data, thread, viewer)
      : [];
  const showVoteCounts =
    !isCollecting ||
    !!(approval ? ballot : vote) ||
    canManagePlanningThread(thread, viewer);
  const results = options.map((option) => ({
    ...option,
    total:
      thread.kind !== "vote" || !showVoteCounts
        ? 0
        : (data.planning_option_counts?.find(
            (row) =>
              row.thread_id === threadId && row.proposal_id === option.id,
          )?.total ??
          (approval
            ? ballots.filter(
                (row) =>
                  row.proposal_ids.includes(option.id) &&
                  !planningPeopleBlocked(data, option.author_id, row.user_id),
              ).length
            : votes.filter((row) => row.proposal_id === option.id).length)),
  }));
  const eligibleResults =
    isCollecting || phase === "awaiting"
      ? results.filter((option) => Date.parse(option.payload.starts_at) > now)
      : results;
  const maximum = Math.max(0, ...eligibleResults.map((option) => option.total));
  const leaders = maximum
    ? eligibleResults.filter((option) => option.total === maximum)
    : [];
  const support =
    thread.kind === "time"
      ? availabilitySummary(data, thread, viewer, now)
      : null;
  return {
    ...interaction,
    phase,
    isCollecting,
    saved,
    showVoteCounts,
    approval,
    results,
    eligibleResults,
    maximum,
    leaders,
    support,
    selectedOption: results.find(
      (option) => option.id === thread.winner_proposal_id,
    ),
    selectedTime: support?.slots.find(
      (slot) => slot.id === thread.selected_slot_id,
    ),
    pingTotals: {
      interested: responses.filter((row) => row.response === "interested")
        .length,
      maybe: responses.filter((row) => row.response === "maybe").length,
      pass: responses.filter((row) => row.response === "pass").length,
    },
    responseCount:
      thread.kind === "ping"
        ? responses.length
        : thread.kind === "time"
          ? availability.length
          : showVoteCounts && thread.kind === "vote"
            ? approval
              ? ballots.filter(
                  (row) =>
                    row.none_work ||
                    row.proposal_ids.some((id) =>
                      interaction.options.some((option) => option.id === id),
                    ),
                ).length
              : interaction.votes.length
            : null,
  };
}
