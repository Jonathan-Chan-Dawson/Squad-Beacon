import { RowChevron } from "@/src/shared/RowChevron";
import { currentActivity } from "@/src/features/beacons/livingActivity";
import { StatusReactionPicker } from "@/src/features/beacons/components/feed/StatusReactionPicker";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import {
  CheckCircle2,
  CircleHelp,
  MinusCircle,
  MessageCircle,
  UserRound,
} from "lucide-react-native";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import {
  selectPersonPreview,
  selectFreshVisiblePersonLocation,
} from "@/src/features/people/previews/personPreview";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { useAvailabilityNow } from "@/src/features/beacons/availabilityClock";
import { Action, useTheme } from "@/src/shared/ui";
import { BeaconIcon } from "@/src/features/beacons/components/BeaconIcon";
import { beaconPreviewWhen } from "./discoveryRanking";
import {
  MapTooltipShell,
  MapTooltipHeader,
  MapTooltipClose,
  MapTooltipButton,
} from "./MapTooltipShell";
import { cardPresentation as card } from "@/src/theme/cardPresentation";
import { mapTooltip } from "./tooltipConstants";
import { visibleSoloActivity } from "./soloActivity";

export function MapPersonPreview({
  personId,
  onClose,
  onBeacon,
}: {
  personId: string;
  onClose(): void;
  onBeacon(id: string): void;
}) {
  const { data, userId, act } = useBeacon();
  const { styles, colors, tokens, semanticColors } = useTheme();
  const mapNow = useNow();
  const presence = data.viewer_id === userId ? data.presence?.find((row) => row.owner_id === personId) : undefined;
  const now = Math.max(mapNow, useAvailabilityNow(Date.parse(presence?.availability_until ?? ""), !!presence));
  const selection = selectPersonPreview(data, personId, userId, now);
  // Solo statuses use the existing activity storage, but are not linked Beacon cards.
  const current = currentActivity(data, personId, userId, now);
  const legacyLinkedBeacon = selectPersonPreview(
    {
      ...data,
      activities: data.activities.filter(
        (activity) => activity.mode !== "solo",
      ),
    },
    personId,
    userId,
    now,
  ).beacon;
  const linkedBeacon =
    data.is_demo || data.capabilities?.living_activity
      ? current?.type === "beacon"
        ? current.activity
        : undefined
      : legacyLinkedBeacon;
  const solo =
    current?.type === "activity_note"
      ? current.activity
      : linkedBeacon && Date.parse(linkedBeacon.starts_at) <= now
        ? undefined
        : visibleSoloActivity(data, personId, userId, now);
  if (!selection.canViewFullProfile || !selection.profile || !userId)
    return null;
  const profile = selection.profile;
  const availabilityToken =
    tokens.availability[
      selection.availability === "ending-soon"
        ? "endingSoon"
        : selection.availability
    ];
  const location = selectFreshVisiblePersonLocation(
    data,
    personId,
    userId,
    now,
  );
  const request = data.friendships.find(
    (row) =>
      row.status === "pending" &&
      ((row.sender_id === userId && row.recipient_id === personId) ||
        (row.sender_id === personId && row.recipient_id === userId)),
  );
  const availability = visibleSoloActivity(data, personId, userId, now);
  const free =
    selection.availability === "available" ||
    selection.availability === "ending-soon";
  const StatusIcon = free
    ? CheckCircle2
    : selection.availability === "unavailable"
      ? MinusCircle
      : CircleHelp;
  const status = free
    ? "Free to hang"
    : selection.availability === "unavailable"
      ? "Busy"
      : "Availability not shared";
  const minutes = availability
    ? Math.max(1, Math.ceil((Date.parse(availability.ends_at) - now) / 60000))
    : null;
  const ago = location?.updated_at
    ? Math.max(0, Math.floor((now - Date.parse(location.updated_at)) / 60000))
    : null;
  return (
    <MapTooltipShell testID="map-person-preview" gap={4} paddingTop={6}>
      <MapTooltipHeader
        controls={
          <MapTooltipClose label="Close person preview" onClose={onClose} />
        }
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View
            style={{
              padding: 2,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: selection.canMessage ? semanticColors.accent : colors.line,
            }}
          >
            <ProfileAvatar profile={profile} size={mapTooltip.avatarSize} status={selection.availability} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <Text
              accessibilityRole="header"
              numberOfLines={solo ? 2 : 1}
              style={[
                styles.h2,
                { fontSize: mapTooltip.titleSize, textAlign: "left" },
              ]}
            >
              {profile.name}
              {solo ? " · Solo Activity" : ""}
            </Text>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              <Text
                numberOfLines={1}
                style={[styles.muted, { flexShrink: 1, fontSize: 12 }]}
              >
                @{profile.username}
              </Text>
              {selection.canMessage && (
                <Text
                  style={[
                    styles.label,
                    {
                      fontSize: 10,
                      borderRadius: 7,
                      paddingHorizontal: 5,
                      backgroundColor: colors.line,
                    },
                  ]}
                >
                  Friend
                </Text>
              )}
            </View>
          </View>
        </View>
      </MapTooltipHeader>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          alignSelf: "flex-start",
          gap: 5,
          backgroundColor: availabilityToken.tint,
          paddingHorizontal: 8,
          paddingVertical: 2,
          borderRadius: 12,
          maxWidth: "100%",
        }}
      >
        <StatusIcon size={14} color={availabilityToken.color} />
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            { flexShrink: 1, fontSize: 12, color: colors.ink },
          ]}
        >
          {selection.availabilityDetail?.label ?? status}
          {!presence && minutes
            ? ` \u00b7 ends in ${minutes < 60 ? `${minutes} min` : `${Math.ceil(minutes / 60)} hrs`}`
            : ""}
        </Text>
      </View>
      {selection.availabilityDetail?.note ? <Text style={styles.muted}>{selection.availabilityDetail.note}</Text> : null}
      {selection.sharedContexts[0] && (
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            {
              alignSelf: "flex-start",
              maxWidth: "100%",
              fontSize: 11,
              borderRadius: 8,
              paddingHorizontal: 7,
              paddingVertical: 3,
              backgroundColor: colors.line,
            },
          ]}
        >
          {selection.sharedContexts[0].name}
        </Text>
      )}
      {ago != null && Number.isFinite(ago) && (
        <Text
          numberOfLines={1}
          style={[styles.muted, { fontSize: 11, textAlign: "left" }]}
        >
          Shared {ago < 1 ? "just now" : `${ago}m ago`}
        </Text>
      )}
      {solo && (
        <View testID="map-solo-activity" style={{ gap: card.inlineGap, padding: 6, borderRadius: card.insetRadius, backgroundColor: colors.surfaceRaised }}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <BeaconIcon mapIcon={solo.map_icon} emoji={solo.decoration_emoji} category={solo.category} size={26} />
            <Text
              numberOfLines={2}
              style={[styles.label, { flex: 1, fontSize: 14 }]}
            >
              {solo.title}
            </Text>
          </View>
          {!!solo.description?.trim() && (
            <Text numberOfLines={2} style={[styles.body, { fontSize: 12 }]}>
              {solo.description}
            </Text>
          )}
          <Text style={[styles.muted, { fontSize: 11 }]}>
            Started{" "}
            {Math.max(
              0,
              Math.floor((now - Date.parse(solo.starts_at)) / 60000),
            ) < 1
              ? "just now"
              : `${Math.floor((now - Date.parse(solo.starts_at)) / 60000)}m ago`}
          </Text>
          {solo.solo_purpose !== "activity_note" && (
            <StatusReactionPicker activityId={solo.id} />
          )}
        </View>
      )}
      {linkedBeacon && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Select ${linkedBeacon.title} Beacon`}
          onPress={() => onBeacon(linkedBeacon.id)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: card.rowGap,
            padding: 6,
            minHeight: 48,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.bg,
            borderRadius: card.insetRadius,
          }}
        >
          <BeaconIcon mapIcon={linkedBeacon.map_icon} emoji={linkedBeacon.decoration_emoji} category={linkedBeacon.category} size={28} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              numberOfLines={1}
              style={[styles.label, { fontSize: 13, textAlign: "left" }]}
            >
              {linkedBeacon.title}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.muted, { fontSize: 11, textAlign: "left" }]}
            >
              {beaconPreviewWhen(linkedBeacon, now)}
            </Text>
          </View>
          <RowChevron color={colors.green} />
        </Pressable>
      )}
      <View style={{ flexDirection: "row", gap: card.rowGap }}>
        {selection.canMessage ? (
          <View style={{ flex: 1 }}>
            <MapTooltipButton
              title="Message"
              icon={<MessageCircle size={15} color={colors.ink} />}
              accessibilityLabel={`Message ${profile.name}`}
              secondary
              compact
              onPress={() =>
                router.push({
                  pathname: "/messages/[id]",
                  params: { id: personId },
                })
              }
            />
          </View>
        ) : personId !== userId ? (
          <View style={{ flex: 1 }}>
            <Action
              title={
                request
                  ? request.sender_id === userId
                    ? "Requested"
                    : "Accept Friend"
                  : "Add Friend"
              }
              disabled={request?.sender_id === userId}
              secondary
              compact
              run={() =>
                request
                  ? act("accept_friend", { id: request.id })
                  : act("friend_request", { username: profile.username })
              }
            />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <MapTooltipButton
            title="Profile"
            accessibilityLabel="View profile"
            icon={<UserRound size={15} color={semanticColors.onAccent} />}
            compact
            onPress={() =>
              router.push({
                pathname: "/person/[id]",
                params: { id: personId },
              })
            }
          />
        </View>
      </View>
    </MapTooltipShell>
  );
}
