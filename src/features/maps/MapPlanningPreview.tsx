import React, { useContext } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { ArrowRight, ChevronDown, ChevronUp, CheckCircle2, Clock3, ListChecks, MapPin, Users } from "lucide-react-native";
import { BeaconIcon } from "@/src/features/beacons/components/BeaconIcon";
import { cardSocialPreview } from "@/src/features/beacons/cardSocialPreview";
import { PlanningOptionIcon } from "@/src/features/planning/PlanningControls";
import { canReadBeaconActivity } from "@/src/features/beacons/beaconModules";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import { PlanningTypeIcon, planningCreationModes } from "@/src/features/planning/PlanningKindSelector";
import {
  planningInterestedProfiles,
  planningPresentation,
  planningStatusText,
} from "@/src/features/planning/planningPresentation";
import { PlanningResponseControls } from "@/src/features/planning/PlanningResponseControls";
import {
  planningSlotDateLabel,
  planningSlotDayKey,
  planningTimeSummary,
} from "@/src/features/planning/creationTiming";
import { useBeacon } from "@/src/shared/store";
import { Button, Txt, useTheme } from "@/src/shared/ui";
import { useNow } from "@/src/shared/useNow";
import type { MapContextPoint } from "./contextFilters";
import { MapCallout, MapCalloutNaturalHeight } from "./MapCallout";
import { MapTooltipClose } from "./MapTooltipShell";

type Props = {
  point: MapContextPoint;
  anchor: React.ComponentProps<typeof MapCallout>["anchor"];
  bounds: React.ComponentProps<typeof MapCallout>["bounds"];
  onClose: () => void;
  onOpen: (id: string) => void;
};

export function MapPlanningPreview(props: Props) {
  const { data, userId } = useBeacon();
  const now = useNow();
  const result =
    userId &&
    planningPresentation(data, userId, props.point.threadId ?? "", now);
  if (!result) return null;
  const available =
    props.bounds.height - props.bounds.top - props.bounds.bottom;
  return (
    <MapCallout
      anchor={props.anchor}
      bounds={props.bounds}
      compact
      pointWhenClamped
      maxWidth={360}
      maxContentHeight={Math.max(0, Math.min(360, available))}
      onDismiss={props.onClose}
      testID="map-planning-callout"
    >
      <PlanningPreviewContent
        key={result.thread.id}
        {...props}
        available={available}
        result={result}
        now={now}
      />
    </MapCallout>
  );
}

function PlanningPreviewContent({
  point,
  bounds,
  available,
  result,
  now,
  onClose,
  onOpen,
}: Props & {
  available: number;
  result: NonNullable<ReturnType<typeof planningPresentation>>;
  now: number;
}) {
  const { data, userId } = useBeacon();
  const { colors, styles, semanticColors: ink } = useTheme();
  const { fontScale } = useWindowDimensions();
  const measure = useContext(MapCalloutNaturalHeight);
  const [headerHeight, setHeaderHeight] = React.useState(110);
  const [bodyHeight, setBodyHeight] = React.useState(0);
  const [footerHeight, setFooterHeight] = React.useState(60);
  React.useEffect(() => {
    measure?.(headerHeight + bodyHeight + footerHeight + 2);
  }, [measure, headerHeight, bodyHeight, footerHeight]);
  const {
    thread,
    phase,
    isCollecting,
    support,
    selectedTime,
    selectedOption,
    eligibleResults,
    pingTotals,
  } = result;
  const mode = planningCreationModes.find(({ kind }) => kind === thread.kind)!;
  const titleStartsWithKind = thread.title.toLocaleLowerCase().startsWith(`${mode.label.toLocaleLowerCase()} `) ||
    thread.title.toLocaleLowerCase() === mode.label.toLocaleLowerCase();
  const ping = thread.kind === "ping";
  const tight = available < 290 || fontScale > 1.2;
  const quickPing =
    ping &&
    isCollecting &&
    result.eligible &&
    thread.owner_id !== userId &&
    bounds.width >= 320 &&
    available >= 320 &&
    fontScale <= 1.15;
  const linked =
    phase === "materialized"
      ? data.activities.find(
          (activity) =>
            activity.id === thread.materialized_activity_id &&
            !!userId &&
            canReadBeaconActivity(data, activity, userId),
        )
      : undefined;
  const social = linked && userId && !tight ? cardSocialPreview(data, userId, linked.id) : null;
  const avatars = social
    ? (social.rosterAllowed ? social.attendeeAvatars : social.friendAvatars)
    : ping && !tight && !linked
      ? planningInterestedProfiles(data, userId, result.responses)
      : [];
  const socialLabel = linked
    ? social?.rosterAllowed && social.capacity.count > 0 ? `${social.capacity.count} going` : undefined
    : result.responseCount
      ? ping
        ? [
            pingTotals.interested > 0 && `${pingTotals.interested} interested`,
            pingTotals.maybe > 0 && `${pingTotals.maybe} maybe`,
          ].filter(Boolean).join(" · ") || undefined
        : `${result.responseCount} ${thread.kind === "vote" ? "voted" : "responded"}`
      : undefined;
  const timeSlots = support?.slots ?? [];
  const [expanded, setExpanded] = React.useState(false);
  const limit = support ? (tight ? 1 : 2) : (tight ? 1 : thread.kind === "vote" ? 3 : 2);
  const visibleTimes = expanded ? timeSlots : timeSlots.slice(0, limit);
  const visibleChoices = expanded ? eligibleResults : eligibleResults.slice(0, limit);
  const additional = (support ? timeSlots.length : eligibleResults.length) - limit;
  const actionTitle = linked
    ? "View Beacon"
    : ping
      ? "View Ping"
      : thread.kind === "time"
        ? isCollecting && result.eligible
          ? "Choose your times"
          : "View Find a Time"
        : thread.kind === "vote"
          ? isCollecting && result.eligible
            ? "Open vote"
            : "View Vote"
          : "View draw";
  const open = () =>
    linked
      ? router.push({ pathname: "/activity/[id]", params: { id: linked.id } })
      : onOpen(thread.id);
  return (
    <View
      testID="map-planning-preview"
      style={{
        flexShrink: 1,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 16,
        backgroundColor: colors.white,
        overflow: "hidden",
      }}
    >
      <View
        onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
        style={{ paddingLeft: 10, paddingRight: 4, paddingTop: 5, paddingBottom: 5, flexShrink: 0 }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 7,
          }}
        >
          <View style={{ marginTop: 5 }}><PlanningTypeIcon kind={thread.kind} size={29} /></View>
          <View style={{ flex: 1, minWidth: 0, gap: 2, paddingTop: 3 }}>
            {!titleStartsWithKind && (
              <Text style={[styles.label, { color: ink.textSecondary }]}>{mode.label}</Text>
            )}
            <Text accessibilityRole="header" numberOfLines={2}
              style={[styles.h2, { fontSize: 16, lineHeight: 20, color: ink.textPrimary }]}>
              {thread.title}
            </Text>
          </View>
          <MapTooltipClose
            label={`Close ${mode.label} preview`}
            onClose={onClose}
          />
        </View>
        {!!point.planningPlace && !tight && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              marginTop: 3,
            }}
          >
            <MapPin size={13} color={colors.muted} />
            <Text numberOfLines={1} style={[styles.muted, { flex: 1 }]}>
              {point.planningPlace}
            </Text>
          </View>
        )}
      </View>
      <ScrollView
        nestedScrollEnabled
        style={{ flexShrink: 1 }}
        onContentSizeChange={(_, height) => setBodyHeight(height)}
        contentContainerStyle={{
          gap: 5,
          paddingHorizontal: 10,
          paddingBottom: 5,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {linked ? <CheckCircle2 size={15} color={ink.success} aria-hidden /> : <Clock3 size={15} color={ink.textSecondary} aria-hidden />}
          <Text style={[styles.muted, { flex: 1, color: linked ? ink.success : ink.textSecondary }]}>
            {planningStatusText(thread, phase)}
          </Text>
        </View>
        {linked ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <BeaconIcon category={linked.category} size={28} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.body, { fontWeight: "700" }]}>{linked.title}</Text>
            </View>
          </View>
        ) : selectedTime ? (
          <Txt>
            {planningTimeSummary(
              selectedTime.starts_at,
              selectedTime.timezone,
              now,
              selectedTime.ends_at,
            )}
          </Txt>
        ) : selectedOption ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <PlanningOptionIcon
              category={selectedOption.payload.category}
              size={26}
            />
            <View style={{ flex: 1 }}>
              <Txt>{selectedOption.payload.title}</Txt>
            </View>
          </View>
        ) : (
          <>
            {thread.kind === "draw" && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <ListChecks size={15} color={ink.textSecondary} aria-hidden />
                <Txt muted>{eligibleResults.length} eligible {eligibleResults.length === 1 ? "choice" : "choices"}</Txt>
              </View>
            )}
            {isCollecting &&
              visibleTimes.map((slot, index) => {
                const previous = visibleTimes[index - 1];
                const sameDay =
                  previous &&
                  planningSlotDayKey(previous) === planningSlotDayKey(slot);
                return (
                  <View
                    key={slot.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "flex-start",
                      gap: 7,
                    }}
                  >
                    <View style={{ width: 15, paddingTop: 3 }}>
                      {!sameDay && <Clock3 size={14} color={colors.muted} />}
                    </View>
                    <View
                      style={{
                        flex: 1,
                        minWidth: 0,
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 5,
                        alignItems: "baseline",
                      }}
                    >
                      {!sameDay && (
                        <Text style={styles.muted}>
                          {planningSlotDateLabel(slot)}
                        </Text>
                      )}
                      <Text style={[styles.body, { fontWeight: "600" }]}>
                        {planningTimeSummary(
                          slot.starts_at,
                          slot.timezone,
                          now,
                          slot.ends_at,
                          false,
                        )}
                      </Text>
                    </View>
                  </View>
                );
              })}
            {isCollecting &&
              visibleChoices.map((option) => (
                <View
                  key={option.id}
                  style={{ flexDirection: "row", alignItems: "center", gap: 7 }}
                >
                  <PlanningOptionIcon category={option.payload.category} size={22} />
                  <Text style={[styles.body, { flex: 1, fontSize: 14 }]}>
                    {option.payload.title}
                  </Text>
                </View>
              ))}
            {isCollecting && additional > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setExpanded((value) => !value)}
                style={({ pressed }) => ({
                  minHeight: 44, alignSelf: "flex-start", alignItems: "center",
                  flexDirection: "row", gap: 6, opacity: pressed ? 0.65 : 1,
                })}
              >
                <Text style={{ color: ink.accent, fontSize: 13, fontWeight: "600" }}>
                  {expanded ? "Show fewer" : `+${additional} more ${support
                    ? additional === 1 ? "time" : "times"
                    : additional === 1 ? "choice" : "choices"}`}
                </Text>
                {expanded ? <ChevronUp size={15} color={ink.accent} /> : <ChevronDown size={15} color={ink.accent} />}
              </Pressable>
            )}
          </>
        )}
        {(!!avatars?.length || !!socialLabel) && (
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 7 }}>
            {!!avatars?.length ? avatars.map((profile) => (
              <ProfileAvatar key={profile.id} profile={profile} size={22} />
            )) : <Users size={15} color={ink.textSecondary} aria-hidden />}
            {socialLabel && <Text style={[styles.muted, { color: ink.textSecondary }]}>{socialLabel}</Text>}
          </View>
        )}
      </ScrollView>
      <View
        onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
        style={{
          paddingHorizontal: 10,
          paddingTop: 2,
          paddingBottom: 8,
          gap: 5,
          flexShrink: 0,
        }}
      >
        {quickPing && (
          <PlanningResponseControls
            threadId={thread.id}
            expanded={false}
            compactPing
            showResults={false}
          />
        )}
        <Button
          compact
          title={actionTitle}
          icon={<ArrowRight size={16} color={quickPing ? ink.textPrimary : ink.onAccent} />}
          secondary={quickPing}
          onPress={open}
        />
      </View>
    </View>
  );
}
