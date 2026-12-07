import {
  BarChart3,
  CheckCircle2,
  Clock3,
  Dices,
  List,
  Pencil,
  Users,
} from "lucide-react-native";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import { useBeacon } from "@/src/shared/store";
import { Button, Txt, useTheme } from "@/src/shared/ui";
import { useNow } from "@/src/shared/useNow";
import { slotLabel } from "./connected";
import {
  PlanningChoiceRow,
  PlanningOptionIcon,
  PlanningDisclosure,
  PlanningResultBar,
  PlanningResultPanel,
} from "./PlanningControls";
import { CouncilResponseExtra } from "./CouncilEnhancements";
import {
  planningInterestedProfiles,
  planningStatusText,
  planningPresentation,
} from "./planningPresentation";

const timeTotals = (slot: { yes: number; maybe: number; no: number }) =>
  `${slot.yes} Yes · ${slot.maybe} Maybe · ${slot.no} No`;

export function SavedPlanningResponse({
  label,
  onEdit,
}: {
  label: string;
  onEdit: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <CheckCircle2 size={16} color={colors.green} />
      <View style={{ flex: 1 }}>
        <Txt muted>{label}</Txt>
      </View>
      <Button
        compact
        secondary
        title="Edit"
        icon={<Pencil size={14} color={colors.green} />}
        accessibilityLabel="Edit response"
        onPress={onEdit}
      />
    </View>
  );
}

export function PlanningResults({
  threadId,
  compact = false,
  showStatus = true,
  selecting = false,
  onEdit,
  children,
}: {
  threadId: string;
  compact?: boolean;
  showStatus?: boolean;
  selecting?: boolean;
  onEdit?: () => void;
  children?: ReactNode;
}) {
  const { data, userId } = useBeacon();
  const now = useNow();
  const { colors, styles, tokens, semanticColors: c } = useTheme();
  const result = userId && planningPresentation(data, userId, threadId, now);
  if (!result) return null;
  const {
    thread,
    phase,
    isCollecting,
    responseCount,
    support,
    pingTotals,
    selectedOption,
    selectedTime,
    showVoteCounts,
    approval,
    maximum,
    leaders,
    results,
    eligibleResults,
  } = result;
  const isDraw = thread.kind === "draw";
  const isPing = thread.kind === "ping";
  const isVote = thread.kind === "vote";
  const historical = phase === "materialized";
  const target = thread.interest_target;
  const bestTimes =
    support?.slots.filter((slot) => support.recommended.includes(slot.id)) ??
    [];
  const options = isCollecting ? eligibleResults : results;
  const hasExplanation =
    !isCollecting &&
    data.council_explanations?.some(
      (row) => row.thread_id === threadId && row.user_id === userId,
    );
  const unit = approval ? "approvals" : "votes";
  const singularUnit = approval ? "approval" : "vote";
  const leadingTotal = `${maximum} ${maximum === 1 ? singularUnit : unit}`;
  const countsText = isPing
    ? `${pingTotals.interested} Interested · ${pingTotals.maybe} Maybe · ${pingTotals.pass} Pass`
    : null;
  const visibleSupport = options.reduce(
    (total, option) => total + option.total,
    0,
  );
  const interestedProfiles =
    isPing && !historical
      ? planningInterestedProfiles(data, userId, result.responses)
      : [];
  const hasPingResults = isPing && (!isCollecting || !!responseCount || !!target);
  const hasDetails =
    (historical && !!thread.body.trim()) ||
    hasPingResults ||
    !!support?.slots.length ||
    !!options.length;
  const detailsTitle = historical
    ? "Original planning results"
    : isDraw
      ? "Eligible choices"
      : isCollecting
        ? "Results so far"
        : support
          ? "Compare times"
          : "Full results";
  return (
    <View style={{ gap: 9, minWidth: 0 }}>
      {showStatus && !historical && (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 7,
          }}
        >
          {isCollecting ? (
            <Clock3 size={15} color={c.textSecondary} />
          ) : (
            <CheckCircle2
              size={15}
              color={
                phase === "awaiting" || phase === "resolved"
                  ? c.success
                  : c.textSecondary
              }
            />
          )}
          <Text style={[styles.muted, { flexGrow: 1, flexShrink: 1 }]}>
            {selecting && phase === "awaiting"
              ? "Responses closed"
              : planningStatusText(thread, phase)}
          </Text>
          {!isPing && !!responseCount && (
            <View
              style={{ flexDirection: "row", gap: 5, alignItems: "center" }}
            >
              <Users size={14} color={c.textSecondary} />
              <Txt muted>
                {responseCount} {isVote ? "voted" : "responded"}
              </Txt>
            </View>
          )}
        </View>
      )}
      {!historical && isDraw && (
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          <Dices size={15} color={c.textSecondary} />
          <Txt muted>
            {eligibleResults.length} eligible{" "}
            {eligibleResults.length === 1 ? "choice" : "choices"}
            {isCollecting ? " · No response needed" : ""}
          </Txt>
        </View>
      )}
      {!historical && hasPingResults && (
        <View
          style={{
            gap: 9,
            padding: 11,
            backgroundColor: c.surface,
            borderRadius: 12,
          }}
        >
          <View accessibilityLabel={countsText ?? undefined} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Users size={17} color={c.textSecondary} aria-hidden />
            <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4 }}>
              {([
                ["Interested", pingTotals.interested],
                ["Maybe", pingTotals.maybe],
                ["Pass", pingTotals.pass],
              ] as const).map(([label, count]) => (
                <Text key={label} style={[styles.muted, { color: c.textSecondary }]}>
                  <Text style={{ fontWeight: "700", fontVariant: ["tabular-nums"], color: c.textPrimary }}>{count}</Text> {label}
                </Text>
              ))}
            </View>
          </View>
          {!!interestedProfiles.length && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
              {interestedProfiles.map((profile) => <ProfileAvatar key={profile.id} profile={profile} size={22} />)}
            </View>
          )}
          {!!target && (
            <>
              <Txt muted>
                {pingTotals.interested >= target
                  ? "Interest target reached"
                  : `${pingTotals.interested} of ${target} interested`}
              </Txt>
              <PlanningResultBar
                total={pingTotals.interested}
                maximum={target}
              />
            </>
          )}
        </View>
      )}
      {!historical &&
        !isCollecting &&
        !selecting &&
        (selectedTime ? (
          <View style={styles.row}>
            <CheckCircle2 size={17} color={colors.green} />
            <View style={{ flex: 1 }}>
              <Txt>{slotLabel(selectedTime)}</Txt>
              <Txt muted>{timeTotals(selectedTime)}</Txt>
            </View>
          </View>
        ) : selectedOption ? (
          <Txt>
            {isDraw ? "Draw selected" : "Selected option"} ·{" "}
            {selectedOption.payload.title}
          </Txt>
        ) : support && bestTimes.length > 0 ? (
          <View style={{ gap: 4 }}>
            <Text style={styles.label}>
              {bestTimes.length > 1
                ? `${bestTimes.length} equally supported times`
                : "Best-supported time"}
            </Text>
            {!selecting &&
              bestTimes.slice(0, 1).map((slot) => (
                <Txt key={slot.id}>
                  {slotLabel(slot)} · {timeTotals(slot)}
                </Txt>
              ))}
          </View>
        ) : support && !support.respondents ? (
          <Txt muted>No availability responses yet.</Txt>
        ) : isVote && eligibleResults.length > 0 && showVoteCounts ? (
          <Txt>
            {leaders.length > 1
              ? `${leaders.length} options tied · ${leadingTotal} each`
              : leaders.length === 1
                ? `${leaders[0].payload.title} · ${leadingTotal}`
                : `No options received ${unit}.`}
          </Txt>
        ) : null)}
      {children}
      {isCollecting && result.eligible && result.saved && onEdit && (
        <SavedPlanningResponse
          label={
            isPing
              ? `${result.saved.label} · Response saved`
              : result.saved.label
          }
          onEdit={onEdit}
        />
      )}
      {!compact && hasDetails && !selecting && (!isVote || showVoteCounts) && (
        <PlanningDisclosure
          title={detailsTitle}
          icon={
            isDraw ? (
              <List size={16} color={colors.muted} />
            ) : (
              <BarChart3 size={16} color={colors.muted} />
            )
          }
        >
          {historical && !!thread.body.trim() && <Txt muted>{thread.body}</Txt>}
          {isPing && (
            <Txt muted>
              {countsText}
              {target && historical ? ` · Target ${target}` : ""}
            </Txt>
          )}
          {support?.slots.map((slot) => (
            <View key={slot.id} style={{ gap: 3, paddingVertical: 6 }}>
              <Txt>{slotLabel(slot)}</Txt>
              <Txt muted>
                {timeTotals(slot)}
                {slot.id === thread.selected_slot_id ? " · Selected" : ""}
              </Txt>
            </View>
          ))}
          {!!options.length && (
            <PlanningResultPanel
              title={isVote ? "Results" : "Choices"}
              icon={
                isVote ? (
                  <BarChart3 size={17} color={c.accent} />
                ) : (
                  <Dices size={17} color={c.accent} />
                )
              }
            >
              {isVote && approval && visibleSupport > 0 && (
                <Txt muted>Share of counted approvals</Txt>
              )}
              {options.map((option) => {
                const tone =
                  tokens.categories[option.payload.category]?.color ?? c.accent;
                return (
                  <PlanningChoiceRow
                    key={option.id}
                    title={option.payload.title}
                    selected={option.id === thread.winner_proposal_id}
                    description={
                      isVote && showVoteCounts
                        ? `${option.total} ${option.total === 1 ? singularUnit : unit}`
                        : undefined
                    }
                    result
                    value={
                      isVote && visibleSupport > 0
                        ? `${Math.round((option.total / visibleSupport) * 100)}%`
                        : undefined
                    }
                    icon={
                      <PlanningOptionIcon
                        category={option.payload.category}
                        size={26}
                      />
                    }
                  >
                    {isVote && visibleSupport > 0 && (
                      <PlanningResultBar
                        total={option.total}
                        maximum={visibleSupport}
                        tone={tone}
                      />
                    )}
                  </PlanningChoiceRow>
                );
              })}
            </PlanningResultPanel>
          )}
        </PlanningDisclosure>
      )}
      {!compact && hasExplanation && (
        <PlanningDisclosure title="Your private explanation">
          <CouncilResponseExtra threadId={threadId} readOnly />
        </PlanningDisclosure>
      )}
    </View>
  );
}
