import { CollectionArt } from "../../beacons/components/CollectionArt";
import { useBeacon } from "@/src/shared/store";
import { rewardTint } from "@/src/features/beacons/rewardLooks";
import type { SquadIconKey } from "@/src/shared/types";
import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Action, Empty, Sheet, useTheme } from "@/src/shared/ui";
import type { SocialDirectorySummary } from "@/src/features/social/types";
import { CommunityCover, communityTypeLabel } from "./CommunityCard";
import { Postcard } from "@/src/shared/Postcard";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Lock,
  Plus,
  Send,
  X,
} from "lucide-react-native";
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
  const cosmetic = rewardTint(
    data.equipped_looks?.[summary.entity_id]?.community,
  );

  if (props.discoveryCard) {
    const scenes = ["twilight", "park", "sunset"] as const;
    const seed = Array.from(summary.name).reduce(
      (n, ch) => n + ch.charCodeAt(0),
      0,
    );
    return (
      <View
        style={{
          borderRadius: 16,
          overflow: "hidden",
          backgroundColor: cosmetic ?? c.surface,
          marginBottom: 12,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            (props.previewLabel ?? "Preview") + " " + summary.name
          }
          onPress={props.onPreview}
          style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
        >
          <View
            style={{
              padding: 12,
              paddingTop: 33,
              minHeight: 78,
              justifyContent: "flex-end",
              backgroundColor: "#101935",
            }}
          >
            <Postcard scene={scenes[seed % scenes.length]} />
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: "rgba(7,12,35,0.22)" },
              ]}
            />
            <ArrowUpRight
              size={17}
              color="#fff"
              style={{ position: "absolute", right: 12, top: 11 }}
            />
            <Text
              numberOfLines={2}
              style={{
                fontSize: 19,
                lineHeight: 23,
                fontWeight: "800",
                letterSpacing: -0.45,
                color: "#fff",
              }}
            >
              {summary.name}
            </Text>
          </View>
          {!!summary.description && (
            <Text
              numberOfLines={2}
              style={{
                color: colors.ink,
                paddingHorizontal: 12,
                paddingTop: 9,
                fontSize: 14,
                lineHeight: 19,
              }}
            >
              {summary.description}
            </Text>
          )}
        </Pressable>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 10,
            paddingBottom: 3,
            paddingTop: 2,
          }}
        >
          <CommunityAvatar
            type={summary.entity_type}
            iconKey={props.squadIconKey}
            size={26}
          />
          <Text
            style={{
              flex: 1,
              color: c.textSecondary,
              fontSize: 12,
              lineHeight: 16,
            }}
          >
            {visibilityLabel(summary)} · {summary.member_count}{" "}
            {summary.member_count === 1 ? "member" : "members"}
          </Text>
          <DiscoveryAction {...props} />
        </View>
      </View>
    );
  }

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
          style={({ pressed }) => ({
            flex: 1,
            minWidth: 0,
            minHeight: 44,
            justifyContent: "center",
            opacity: pressed ? 0.7 : 1,
          })}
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
              <Text numberOfLines={2} style={styles.muted}>
                {communityTypeLabel(summary.entity_type)} ·{" "}
                {summary.member_count}{" "}
                {summary.member_count === 1 ? "member" : "members"}
              </Text>
            </View>
            {summary.action === "joined" && props.showJoinedStatus && (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
              >
                <Check size={12} color={c.accent} />
                <Text
                  style={{ color: c.accent, fontSize: 12, fontWeight: "600" }}
                >
                  Joined
                </Text>
              </View>
            )}
            {summary.action === "joined" && (
              <ChevronRight size={15} color={c.textSecondary} />
            )}
          </View>
        </Pressable>
        {summary.action !== "joined" ? (
          <View style={{ width: 100, maxWidth: "40%", flexShrink: 0 }}>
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
      style={{
        gap: 8,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${props.previewLabel ?? "Preview"} ${props.summary.name}`}
        onPress={props.onPreview}
        style={{ minHeight: 44, justifyContent: "center", gap: 4 }}
      >
        <CollectionArt
          item={data.equipped_looks?.[summary.entity_id]?.community}
          size={76}
        />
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

function DiscoveryAction({
  summary,
  pending,
  actionDisabled,
  onAction,
}: SummaryContentProps & { actionDisabled?: boolean }) {
  const { colors, semanticColors: c } = useTheme();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const lock = React.useRef(false);
  const action = summary.action;
  const disabled =
    busy ||
    pending ||
    actionDisabled ||
    action === "joined" ||
    action === "invite_required";
  const Icon =
    action === "request"
      ? Send
      : action === "requested"
        ? X
        : action === "invite_required"
          ? Lock
          : action === "joined" || action === "invited"
            ? Check
            : Plus;
  const solid = action === "join" || action === "invited";
  const tint = solid ? c.onAccent : colors.accent;
  async function submit() {
    if (lock.current || disabled) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if ((await onAction()) === false) setError("Try again");
    } catch {
      setError("Try again");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={{ maxWidth: "48%" }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={directoryActionLabel(action)}
        disabled={disabled}
        onPress={submit}
        style={({ pressed }) => ({
          minHeight: 44,
          justifyContent: "center",
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <View
          style={{
            backgroundColor: solid ? colors.accent : c.surfaceSelected,
            borderRadius: 9,
            paddingHorizontal: 11,
            paddingVertical: 7,
            flexDirection: "row",
            gap: 5,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {busy ? (
            <ActivityIndicator size="small" color={tint} />
          ) : (
            <Icon size={14} color={tint} />
          )}
          <Text
            style={{
              flexShrink: 1,
              color: tint,
              fontSize: 13,
              fontWeight: "700",
              lineHeight: 17,
            }}
          >
            {directoryActionLabel(action)}
          </Text>
        </View>
      </Pressable>
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: colors.ink }}>
          {error}
        </Text>
      )}
    </View>
  );
}
