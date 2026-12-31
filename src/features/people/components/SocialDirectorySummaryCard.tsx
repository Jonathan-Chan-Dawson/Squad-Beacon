import { CollectionArt } from "../../beacons/components/CollectionArt";
import { useBeacon } from "@/src/shared/store";
import { rewardTint } from "@/src/features/beacons/rewardLooks";
import type { SquadIconKey } from "@/src/shared/types";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Action, Empty, Sheet, useTheme } from "@/src/shared/ui";
import type { SocialDirectorySummary } from "@/src/features/social/types";
import {
  CommunityCardDetails,
  CommunityCover,
  communityTypeLabel,
} from "./CommunityCard";
import { Check, ChevronRight } from "lucide-react-native";
import { CommunityAvatar } from "./CommunityAvatar";

export function directoryActionLabel(action: SocialDirectorySummary["action"]) {
  return {
    joined: "Joined",
    invited: "Accept invite",
    requested: "Cancel request",
    join: "Join",
    request: "Request",
    invite_required: "Invite only",
  }[action];
}

function visibilityLabel(summary: SocialDirectorySummary) {
  return summary.discoverability === "community"
    ? "Community-only"
    : summary.discoverability === "private"
      ? "Private"
      : "Public";
}

interface SummaryContentProps {
  summary: SocialDirectorySummary;
  onAction: () => Promise<boolean | void> | void;
  pending?: boolean;
}

function SummaryContent({ summary, onAction, pending }: SummaryContentProps) {
  const { styles, colors } = useTheme();
  return (
    <View style={{ gap: 9 }}>
      <CommunityCover type={summary.entity_type} />
      <View style={styles.between}>
        <Text style={styles.label}>
          {communityTypeLabel(summary.entity_type)}
        </Text>
        <Text style={[styles.label, { color: colors.green }]}>
          {visibilityLabel(summary)}
        </Text>
      </View>
      <Text style={styles.h2}>{summary.name}</Text>
      {!!summary.description && (
        <Text style={styles.muted} numberOfLines={3}>
          {summary.description}
        </Text>
      )}
      <Text style={styles.muted}>
        {summary.member_count}{" "}
        {summary.member_count === 1 ? "member" : "members"}
        {summary.child_count > 0 &&
          ` · ${summary.child_count} ${summary.entity_type === "space" ? "linked Squads" : "linked communities"}`}
      </Text>
      {summary.parent_name ? (
        <Text style={styles.muted}>Linked to {summary.parent_name}</Text>
      ) : null}
      <Action
        title={directoryActionLabel(summary.action)}
        disabled={pending || summary.action === "invite_required"}
        run={async () => {
          if ((await onAction()) === false)
            throw new Error("Community action was not completed.");
        }}
      />
      {summary.action === "invite_required" ? (
        <Text style={styles.muted}>
          An invitation from this community is required to join.
        </Text>
      ) : null}
    </View>
  );
}

/** Summary-only presentation: never accepts a roster, message, or child-entity fallback. */
export function SocialDirectorySummaryCard(
  props: SummaryContentProps & {
    onPreview: () => void;
    compact?: boolean;
    squadIconKey?: SquadIconKey;
    discoveryCard?: boolean;
    previewLabel?: string;
    showJoinedStatus?: boolean;
    actionDisabled?: boolean;
  },
) {
  const { styles, colors, semanticColors: c } = useTheme();
  const { summary } = props;
  const { data } = useBeacon();
  const cosmetic = rewardTint(data.equipped_looks?.[summary.entity_id]?.community);

  if (props.compact) {
    return (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingVertical: 10,
          paddingHorizontal: 10,
          overflow: "hidden",
          marginBottom: 6,
          borderRadius: 16,
          backgroundColor: cosmetic ?? c.surface,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${props.previewLabel ?? "Preview"} ${summary.name}`}
          onPress={props.onPreview}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <CommunityAvatar
              type={summary.entity_type}
              iconKey={props.squadIconKey}
              size={36}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text
                numberOfLines={2}
                style={[styles.body, { fontWeight: "700" }]}
              >
                {summary.name}
              </Text>
              <Text numberOfLines={2} style={[styles.muted, props.discoveryCard && { fontSize: 12, lineHeight: 17 }]}>
                {props.discoveryCard ? visibilityLabel(summary) : communityTypeLabel(summary.entity_type)} ·{" "}
                {summary.member_count}{" "}
                {summary.member_count === 1 ? "member" : "members"}
              </Text>
            </View>
            {summary.action === "joined" && props.showJoinedStatus && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <Check size={12} color={c.accent} />
                <Text style={{ color: c.accent, fontSize: 12, fontWeight: "600" }}>Joined</Text>
              </View>
            )}
            {summary.action === "joined" && <ChevronRight size={15} color={c.textSecondary} />}
          </View>
          {props.discoveryCard && !!summary.description && (
            <Text numberOfLines={2} style={{ color: c.textSecondary, fontSize: 13, lineHeight: 17, marginTop: 5 }}>
              {summary.description}
            </Text>
          )}
        </Pressable>
        {summary.action !== "joined" ? (
          <View style={{ width: props.discoveryCard ? 88 : 100, maxWidth: "40%", flexShrink: 0 }}>
            <Action
              compact
              title={directoryActionLabel(summary.action)}
              secondary={
                summary.action === "invite_required" ||
                summary.action === "requested"
              }
              disabled={
                props.pending ||
                props.actionDisabled ||
                summary.action === "invite_required"
              }
              run={async () => {
                if ((await props.onAction()) === false)
                  throw new Error("Community action was not completed.");
              }}
            />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View
      style={
        props.discoveryCard
          ? [styles.card, { padding: 12, gap: 10, borderWidth: 0, backgroundColor: cosmetic ?? c.surface }]
          : {
              gap: 8,
              paddingVertical: 10,
              borderBottomWidth: 1,
              borderBottomColor: colors.line,
            }
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${props.previewLabel ?? "Preview"} ${props.summary.name}`}
        onPress={props.onPreview}
        style={{ minHeight: 44, justifyContent: "center", gap: 4 }}
      >
        <CollectionArt item={data.equipped_looks?.[summary.entity_id]?.community} size={76} />
        {props.discoveryCard ? (
          <CommunityCardDetails
            type={summary.entity_type}
            name={summary.name}
            description={summary.description}
            memberCount={summary.member_count}
            badge={visibilityLabel(summary)}
            context={[
              summary.parent_name && `In ${summary.parent_name}`,
              summary.child_count > 0 &&
                `${summary.child_count} linked ${summary.entity_type === "space" ? "Squads" : "communities"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
            compact
          />
        ) : (
          <>
            <Text style={styles.h2}>{summary.name}</Text>
            <Text style={styles.muted}>
              {communityTypeLabel(summary.entity_type)} · {summary.member_count}{" "}
              members
            </Text>
            {summary.description ? (
              <Text numberOfLines={2} style={styles.muted}>
                {summary.description}
              </Text>
            ) : null}
          </>
        )}
      </Pressable>
      {summary.action !== "joined" || props.showJoinedStatus ? (
        <View style={{ alignSelf: "flex-start" }}>
          <Action
            compact
            title={directoryActionLabel(summary.action)}
            secondary={
              summary.action === "invite_required" ||
              summary.action === "requested"
            }
            disabled={
              props.pending ||
              props.actionDisabled ||
              summary.action === "invite_required" ||
              (props.showJoinedStatus && summary.action === "joined")
            }
            run={async () => {
              if ((await props.onAction()) === false)
                throw new Error("Community action was not completed.");
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

export function SocialDirectorySummaryPreview({
  summary,
  visible,
  onClose,
  onAction,
  pending,
}: {
  summary: SocialDirectorySummary | null;
  visible: boolean;
  onClose: () => void;
  onAction: () => Promise<boolean | void> | void;
  pending?: boolean;
}) {
  return (
    <Sheet title="Community preview" visible={visible} onClose={onClose}>
      {summary ? (
        <SummaryContent
          summary={summary}
          onAction={onAction}
          pending={pending}
        />
      ) : (
        <Empty
          title="Community unavailable"
          body="Refresh discovery to see current summaries."
        />
      )}
    </Sheet>
  );
}
