import { openCommunityProfile } from "@/src/features/social/communityNavigation";
import React from "react";
import { router } from "expo-router";
import { useBeacon } from "@/src/shared/store";
import { rewardsHref, rewardTint } from "@/src/features/beacons/rewardLooks";
import { Text, View } from "react-native";
import { CommunityCover } from "@/src/features/people/components/CommunityCard";

import { CommunityMembershipAction } from "./BeaconCommunityRow";
import { CommunityPublicBeacons } from "./CommunityPublicBeacons";
import { CommunityPublicRelatedCommunities } from "./CommunityPublicRelatedCommunities";
import { communityTypeLabel } from "@/src/features/social/communityPresentation";
import { RelationshipDisclosure } from "@/src/features/social/CommunityProfileAccess";
import type { SocialDirectorySummary } from "@/src/features/social/types";
import { Button, Txt, useTheme } from "@/src/shared/ui";

/** A profile built exclusively from the safe summary returned by the directory RPC. */
export function CommunityPublicProfile({
  summary,
  onSummaryChanged,
}: {
  summary: SocialDirectorySummary;
  onSummaryChanged?: () => Promise<void> | void;
}) {
  const { styles } = useTheme();
  const { data, userId } = useBeacon();
  const id = summary.entity_id;
  const role = summary.entity_type === "squad"
    ? data.squad_members.find((row) => row.squad_id === id && row.user_id === userId)?.role
    : summary.entity_type === "space"
      ? data.space_members.find((row) => row.space_id === id && row.user_id === userId)?.role
      : data.organization_members.find((row) => row.organization_id === id && row.user_id === userId)?.role;
  const tint = rewardTint(data.equipped_looks?.[id]?.community);
  const parentContext =
    summary.parent_type && summary.parent_id
      ? [{ parentType: summary.parent_type, parentId: summary.parent_id }]
      : [];

  return (
    <View style={{ gap: 12 }} testID="community-public-profile">
      <CommunityCover type={summary.entity_type} name={summary.name} tint={tint}>
        <Txt muted>
          {communityTypeLabel(summary.entity_type)} · {summary.member_count}{" "}
          {summary.member_count === 1 ? "member" : "members"}
        </Txt>
        <Txt muted>
          {summary.discoverability === "public" ? "Public" : summary.discoverability === "private" ? "Private" : "Community-only"}
          {" · "}
          {summary.join_mode === "open" ? "Open to join" : summary.join_mode === "request" ? "Request to join" : "Invitation required"}
        </Txt>
      </CommunityCover>
      {!!summary.description.trim() && <Text style={styles.body}>{summary.description}</Text>}
      <CommunityMembershipAction
        summary={summary}
        onChanged={onSummaryChanged}
        allowCancel
      />
      {(role === "owner" || role === "coowner" || role === "admin") && (
        <Button compact secondary title="Shop community looks" onPress={() => router.push(rewardsHref(summary.entity_type, id))} />
      )}

      {summary.entity_type !== "squad" && summary.child_count > 0 && (
        <Txt muted>{summary.child_count} linked {summary.child_count === 1 ? "community" : "communities"}</Txt>
      )}

      {summary.entity_type !== "squad" ? (
        <CommunityPublicRelatedCommunities summary={summary} />
      ) : null}

      {parentContext.length ? (
        <RelationshipDisclosure
          contexts={parentContext}
          current={{ type: summary.entity_type, id: summary.entity_id }}
          entityType="all"
          title="Related communities"
          onOpen={openCommunityProfile}
        />
      ) : null}

      <CommunityPublicBeacons
        type={summary.entity_type}
        entityId={summary.entity_id}
      />
    </View>
  );
}
