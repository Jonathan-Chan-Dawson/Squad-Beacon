import React, { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { RowChevron } from "@/src/shared/RowChevron";
import {
  MapPin,
  Check,
  EyeOff,
  UsersRound,
  UserCheck,
} from "lucide-react-native";
import { SocialSelector } from "@/src/features/people/components/SocialSelector";
import { useBeacon } from "@/src/shared/store";
import { Button, Sheet, Txt, useTheme } from "@/src/shared/ui";
import { useNow } from "@/src/shared/useNow";
import {
  sharingState,
  sharingLabel,
  updatedLabel,
} from "@/src/shared/locationSharing";
import { foregroundSupported, allowSharing } from "@/src/platform/device";
import type { LocationGrant, Payload } from "@/src/shared/types";

export function useSharingActions() {
  const { data, userId, act, demo, getViewerEpoch, viewerEpoch } = useBeacon();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const unavailable = demo
    ? "Demo never shares your location."
    : !foregroundSupported
      ? "Start sharing from the mobile app."
      : !data.capabilities?.location_sharing
        ? "Sharing unavailable on this server."
        : "";
  async function run(
    action: "location_share" | "location_stop",
    payload: Payload,
  ) {
    if (pending.current || !userId || userId !== data.viewer_id) return false;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (action === "location_share") {
        if (unavailable) throw new Error(unavailable);
        await allowSharing();
      }
      if (getViewerEpoch() !== viewerEpoch) return false;
      await act(action, payload);
      return viewerEpoch === getViewerEpoch();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t update sharing.");
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return {
    busy,
    error,
    unavailable,
    clear: () => setError(""),
    share: (
      kind: LocationGrant["kind"],
      recipients: string[],
      activity_id?: string,
    ) => run("location_share", { kind, recipients, activity_id }),
    stop: (id?: string) => run("location_stop", id ? { id } : { scope: "all" }),
  };
}

type Props = {
  compact?: boolean;
  row?: boolean;
  pill?: boolean;
  inline?: boolean;
  iconOnly?: boolean;
  autoOpen?: boolean;
  onDismiss?: () => void;
};
export function ProfileSonarCard(props: Props) {
  const { viewerEpoch } = useBeacon();
  return <LocationControl key={viewerEpoch} {...props} />;
}
function LocationControl({
  autoOpen = false,
  onDismiss,
  iconOnly,
  row,
  pill,
  inline,
}: Props) {
  const { data, userId, locationUnavailable } = useBeacon();
  const { styles, semanticColors: colors, tokens } = useTheme();
  const now = useNow();
  const { regular, temporary, session } = sharingState(data, userId, now);
  const { busy, error, unavailable, clear, share, stop } = useSharingActions();
  const [open, setOpen] = useState(autoOpen);
  const [choice, setChoice] = useState<LocationGrant["kind"] | "off">("off");
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const status = locationUnavailable
    ? "Location unavailable"
    : sharingLabel(regular, session?.expires_at, now);
  const current = regular?.kind ?? "off";
  const audience =
    regular?.kind === "friends"
      ? "Friends"
      : regular
        ? "Selected friends (" + regular.recipients.length + ")"
        : "Nobody";
  function close() {
    setOpen(false);
    setEditing(false);
    clear();
  }
  async function save() {
    const ok =
      choice === "off"
        ? !regular || (await stop(regular.id))
        : await share(choice, choice === "selected" ? selected : []);
    if (ok) setEditing(false);
  }
  const active = !!session;
  const color = active ? colors.accent : colors.textSecondary;
  return (
    <View style={{ minWidth: 0, flexShrink: 1 }} testID="home-sonar-control">
      {!autoOpen && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Location sharing, " + status}
          onPress={() => setOpen(true)}
          style={{ minHeight: 44, minWidth: 44, justifyContent: "center" }}
        >
          <View
            testID="sonar-pill-visual"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              justifyContent: "center",
              ...(pill
                ? {
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: 8,
                    minHeight: 30,
                    backgroundColor: colors.surface,
                  }
                : {}),
            }}
          >
            <MapPin size={15} color={color} />
            {!iconOnly && (
              <Text
                numberOfLines={1}
                style={{ ...tokens.type.caption, color, flexShrink: 1 }}
              >
                {row ? "Location sharing · " : ""}
                {pill || inline
                  ? locationUnavailable
                    ? "Unavailable"
                    : active
                      ? "Sharing"
                      : "Location off"
                  : status}
              </Text>
            )}
          </View>
        </Pressable>
      )}
      <Sheet
        title="Location sharing"
        visible={open}
        onClose={close}
        onDismiss={onDismiss}
      >
        <View style={{ gap: 12 }}>
          <Txt muted>
            Your approximate location updates while you use the app. Your last
            update can stay visible for up to 8 hours.
          </Txt>
          {session && (
            <Txt muted>
              {locationUnavailable
                ? "Location unavailable"
                : updatedLabel(session.updated_at, now)}
            </Txt>
          )}
          {!!unavailable && <Txt muted>{unavailable}</Txt>}
          {!editing ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Who can see you · " + audience}
              onPress={() => {
                setChoice(current);
                setSelected(regular?.recipients ?? []);
                clear();
                setEditing(true);
              }}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                padding: 16,
                borderRadius: 16,
                backgroundColor: pressed
                  ? colors.surfaceSelected
                  : colors.surfaceRaised,
              })}
            >
              <MapPin size={20} color={colors.accent} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.muted}>Who can see you</Text>
                <Text style={styles.h2}>{audience}</Text>
              </View>
              <RowChevron color={colors.textSecondary} />
            </Pressable>
          ) : (
            <>
              <View
                style={{
                  borderRadius: 16,
                  overflow: "hidden",
                  backgroundColor: colors.surfaceRaised,
                }}
              >
                {(["off", "friends", "selected"] as const).map((kind, i) => {
                  const Icon = [EyeOff, UsersRound, UserCheck][i];
                  const label = ["Nobody", "Friends", "Selected friends"][i];
                  const picked = choice === kind;
                  return (
                    <Pressable
                      key={kind}
                      accessibilityRole="button"
                      accessibilityLabel={label}
                      accessibilityState={{ selected: picked, disabled: busy }}
                      disabled={busy}
                      onPress={() => setChoice(kind)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                        padding: 16,
                        backgroundColor: picked
                          ? colors.surfaceSelected
                          : undefined,
                      }}
                    >
                      <Icon
                        size={20}
                        color={picked ? colors.accent : colors.textSecondary}
                      />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={[styles.body, { fontWeight: "600" }]}>
                          {label}
                        </Text>
                        {kind === "friends" && (
                          <Text style={styles.muted}>
                            Includes current and future accepted friends.
                          </Text>
                        )}
                        {kind === "selected" && (
                          <Text style={styles.muted}>
                            Only the people you choose
                          </Text>
                        )}
                      </View>
                      {picked && <Check size={20} color={colors.accent} />}
                    </Pressable>
                  );
                })}
              </View>
              {choice === "selected" && (
                <SocialSelector
                  groupBehavior="filterFriends"
                  compactFilters
                  bulk
                  supportedKinds={["friend"]}
                  selected={selected.map((id) => ({ kind: "friend", id }))}
                  onChange={(rows) =>
                    setSelected(
                      rows.filter((r) => r.kind === "friend").map((r) => r.id),
                    )
                  }
                  disabled={busy}
                  selectionLabel="Share location with"
                />
              )}
              <Button
                title="Save"
                disabled={
                  busy ||
                  (choice !== "off" && !!unavailable) ||
                  (choice === "selected" && !selected.length)
                }
                onPress={() => void save()}
              />
              <Button
                secondary
                title="Cancel"
                onPress={() => {
                  clear();
                  setEditing(false);
                }}
              />
            </>
          )}
          {!editing && !!temporary.length && <Txt>Temporary sharing</Txt>}
          {!editing &&
            temporary.map((g) => (
              <View
                key={g.id}
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <View style={{ flex: 1 }}>
                  <Txt>
                    {g.kind === "activity"
                      ? (data.activities.find((a) => a.id === g.activity_id)
                          ?.title ?? "Beacon")
                      : (data.profiles.find((p) => p.id === g.recipients[0])
                          ?.name ?? "Friend")}
                  </Txt>
                  <Txt muted>
                    Until{" "}
                    {new Date(g.expires_at).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </Txt>
                </View>
                <Button
                  compact
                  secondary
                  title="Stop"
                  disabled={busy}
                  onPress={() => void stop(g.id)}
                />
              </View>
            ))}
          {session && !session.foreground && (
            <Txt>
              Previous temporary share · until{" "}
              {new Date(session.expires_at).toLocaleString()}
            </Txt>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          {!editing && active && (
            <Button
              secondary
              disabled={busy}
              title="Stop all sharing"
              onPress={() => void stop()}
            />
          )}
        </View>
      </Sheet>
    </View>
  );
}
