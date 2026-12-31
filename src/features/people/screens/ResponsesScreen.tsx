import { NavigationFilterChip } from "@/src/shared/NavigationTabs";
import { RowChevron } from "@/src/shared/RowChevron";
import { planningIsMuted } from "@/src/features/messages/notificationPreferences";
import { PlanningModeMenu } from "@/src/features/planning/PlanningKindSelector";
import { SemanticEmpty } from "@/src/features/onboarding/OnboardingUI";
import { BeaconParticipation } from "@/src/features/beacons/useBeaconParticipation";
import { canReadBeaconActivity } from "@/src/features/beacons/beaconModules";
import React, { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  Bell,
  ChevronDown,
  Plus,
  RefreshCw,
  CheckCheck,
  MapPin,
  Inbox,
} from "lucide-react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Action, Button, Field, Screen, Txt, useTheme } from "@/src/shared/ui";
import { matchesSearch } from "@/src/shared/search";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { informationalNotices, responseScope } from "../attention";
import { useResponseInvitations } from "../usePlanningResponses";
import {
  planningInbox,
  inboxSections,
  type InboxSection,
} from "@/src/features/planning/inbox";
import { DecisionRow } from "@/src/features/planning/DecisionRow";
import { randomUUID } from "expo-crypto";

const filters = ["All", "Pings", "Decisions", "Invites"] as const;
type Filter = (typeof filters)[number];

export default function ResponsesScreen() {
  const { userId, viewerEpoch, demo } = useBeacon();
  return <ResponsesContent key={`${userId}:${viewerEpoch}:${demo}`} />;
}

function ResponsesContent() {
  const { styles, colors } = useTheme();
  const { data, userId, loading, error, refresh, act } = useBeacon();
  const now = useNow();
  const allInvitations = useResponseInvitations(now);
  const params = useLocalSearchParams<{ threadId?: string; section?: string; scope?: string }>();
  const scope = !params.threadId && (params.scope === "beacons" || params.scope === "communities" || params.scope === "profile") ? params.scope : undefined;
  const showPlanning = !scope || scope === "beacons";
  const [query, setQuery] = useState("");
  const search = React.useDeferredValue(query.trim());
  const scopedInvites = allInvitations.filter((row) => !scope || responseScope(row.id) === scope);
  const invitations = scopedInvites.filter(item => !search || matchesSearch(search, item.title, item.sourceLabel));
  const [section, setSection] = useState<"actions" | "updates">(params.section === "updates" && !params.threadId ? "updates" : "actions");
  const notices = informationalNotices(data, userId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const unread = notices.filter((notice) => !notice.read_at).length;
  const [filter, setFilter] = useState<Filter>("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = scopedInvites.find((item) => item.id === selectedId);
  const [expandedId, setExpandedId] = useState<string | null>(
    params.threadId ?? null,
  );
  const [sectionOpen, setSectionOpen] = useState<Record<InboxSection, boolean>>(
    {
      "Organizer Actions": true,
      "Needs Response": true,
      "Answered & Active": false,
      History: false,
    },
  );
  const [scrollRequest, setScrollRequest] = useState<{
    y: number;
    sequence: number;
  }>();
  const focusedLink = useRef<string | null>(null);
  const positions = useRef({ list: 0, sections: {} as Record<string, number> });
  const [creating, setCreating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [completedInvites, setCompletedInvites] = useState<
    { id: string; title: string }[]
  >([]);
  const decisions = React.useMemo(() => showPlanning ? planningInbox(data, userId, now) : [],
    [showPlanning, data, userId, now]);
  // Paint the first screen before mounting a crowded inbox. Deep links need
  // every preceding row measured immediately for their scroll position.
  const showAllRows = React.useDeferredValue(true, false) || !!params.threadId;
  const linkedSection = params.threadId
    ? String(
        decisions.find((item) => item.thread.id === params.threadId)?.section ??
          "",
      )
    : "";
  useFocusEffect(
    useCallback(() => {
      if (params.threadId && linkedSection)
        setSectionOpen((current) => ({ ...current, [linkedSection]: true }));
    }, [params.threadId, linkedSection]),
  );
  const [placement, setPlacement] = useState<{
    viewer: string | null;
    sections: Record<string, InboxSection>;
  }>({ viewer: userId, sections: {} });
  const regroup = useCallback(
    () => setPlacement({ viewer: userId, sections: {} }),
    [userId],
  );
  useFocusEffect(
    useCallback(() => {
      regroup();
      focusedLink.current = null;
      if (params.threadId) {
        setQuery("");
        setSection("actions");
        setExpandedId(params.threadId);
        setFilter("All");
      }
    }, [regroup, params.threadId]),
  );
  const rows = decisions.filter(item => !search || matchesSearch(search, item.thread.title, item.thread.kind)).filter(
    (item) =>
      filter === "All" ||
      filter ===
        (
          {
            ping: "Pings",
            vote: "Decisions",
            draw: "Decisions",
            time: "Decisions",
          } as const
        )[item.thread.kind],
  );
  const mutedRows = rows.filter((item) =>
    (item.section === "Organizer Actions" || item.section === "Needs Response") &&
    planningIsMuted(data, userId, item.thread, now) && item.thread.id !== params.threadId,
  );
  const mutedIds = new Set(mutedRows.map((item) => item.thread.id));
  const showInvites = filter === "All" || filter === "Invites";
  function freezePlacement() {
    setPlacement((current) =>
      current.viewer === userId && Object.keys(current.sections).length
        ? current
        : {
            viewer: userId,
            sections: Object.fromEntries(
              decisions.map((item) => [item.thread.id, item.section]),
            ),
          },
    );
  }
  const sectionFor = (item: (typeof decisions)[number]) =>
    placement.viewer === userId
      ? (placement.sections[item.thread.id] ?? item.section)
      : item.section;
  const answered =
    showPlanning && data.viewer_id === userId && userId
      ? data.activities
          .filter(
            (activity) =>
              activity.mode !== "solo" &&
              activity.status === "scheduled" &&
              Date.parse(activity.ends_at) > now &&
              canReadBeaconActivity(data, activity, userId) &&
              (!search || matchesSearch(search, activity.title, activity.category)) &&
              data.rsvps.some(
                (row) =>
                  row.activity_id === activity.id &&
                  row.user_id === userId &&
                  ["interested", "declined"].includes(row.status),
              ),
          )
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      : [];
  const selectedBeaconId =
    selected?.id.startsWith("beacon:") && selected.title === "Beacon invitation"
      ? selected.id.split(":")[1]
      : null;
  function row(
    id: string,
    title: string,
    source: string | undefined,
    status: string,
    Icon: typeof Bell,
    open: () => void,
  ) {
    return (
      <Pressable
        key={id}
        accessibilityRole="button"
        accessibilityLabel={`Open ${title}`}
        onPress={open}
        style={({ pressed }) => ({
          minHeight: 76,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.line,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Icon size={20} color={colors.green} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text numberOfLines={2} style={[styles.body, { fontWeight: "700" }]}>
            {title}
          </Text>
          {source ? (
            <Text numberOfLines={1} style={styles.muted}>
              {source}
            </Text>
          ) : null}
          <Text style={styles.label}>{status}</Text>
        </View>
        <RowChevron color={colors.muted} />
      </Pressable>
    );
  }
  return (
    <Screen
      title="Responses & Invitations"
      eyebrow=""
      showDemoNotice={false}
      compactHeader
      scrollRequest={scrollRequest}
      scrollStateKey="responses"
    >
      <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 8 }}>
        {(["actions", "updates"] as const).map((value) => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: section === value }} aria-selected={section === value} onPress={() => setSection(value)} style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderColor: section === value ? colors.green : colors.line }}><Text style={styles.label}>{value === "actions" ? "Needs Action" : `Updates${unread ? ` · ${unread}` : ""}`}</Text></Pressable>)}
      </View>
      {section === "updates" ? <View style={{ gap: 12 }}>
        {error ? <Txt>Couldn&apos;t load updates. {error}</Txt> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          <Action compact secondary title="Refresh" accessibilityLabel="Refresh updates"
            icon={<RefreshCw size={15} color={colors.green} />} run={refresh} />
          {unread > 0 && <Action compact secondary title="Mark all read"
            icon={<CheckCheck size={16} color={colors.green} />} run={() => act("read_notices")} />}
        </View>
        {!loading && !error && !notices.length && <Txt muted>You&apos;re all caught up. New updates will appear here.</Txt>}
        {notices.slice(0, 50).map((notice) => (
          <Pressable key={notice.id} accessibilityRole="button"
            accessibilityLabel={notice.activity_id ? "Open on map" : "Review responses"}
            accessibilityHint={notice.body}
            onPress={() => notice.activity_id
              ? router.push({ pathname: "/(tabs)", params: { beacon: notice.activity_id } })
              : setSection("actions")}
            style={({ pressed }) => ({
              flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 16,
              backgroundColor: notice.read_at ? colors.white : colors.lime, opacity: pressed ? 0.7 : 1,
            })}
          >
            {notice.activity_id ? <MapPin size={18} color={colors.green} /> : <Inbox size={18} color={colors.green} />}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.body, { fontWeight: notice.read_at ? "400" : "700" }]}>{notice.body}</Text>
              <Text style={[styles.label, { color: colors.green }]}>{notice.activity_id ? "Open on map" : "Review responses"}</Text>
            </View>
            <RowChevron color={colors.muted} />
          </Pressable>
        ))}
      </View> : <>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          marginBottom: -8,
        }}
      >
        {showPlanning ? <Pressable
          accessibilityRole="button"
          accessibilityLabel="+ New"
          accessibilityState={{ expanded: creating }}
          onPress={() => setCreating(!creating)}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <View
            style={{
              minHeight: 32,
              paddingHorizontal: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              backgroundColor: colors.surfaceRaised,
              borderRadius: 9,
            }}
          >
            <Plus size={14} color={colors.ink} />
            <Text style={[styles.label, { fontSize: 12 }]}>New</Text>
          </View>
        </Pressable> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={refreshing ? "Refreshing" : "Refresh"}
          accessibilityState={{ busy: refreshing, disabled: refreshing }}
          disabled={refreshing}
          onPress={() => {
            setRefreshing(true);
            setRefreshError("");
            void refresh()
              .then(regroup)
              .catch((e: unknown) =>
                setRefreshError(
                  e instanceof Error
                    ? e.message
                    : "Couldn't refresh. Try again.",
                ),
              )
              .finally(() => setRefreshing(false));
          }}
          style={{
            minHeight: 44,
            justifyContent: "center",
            paddingHorizontal: 8,
            opacity: refreshing ? 0.6 : 1,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <RefreshCw size={13} color={colors.muted} />
            <Text style={[styles.label, { fontSize: 12, color: colors.muted }]}>
              {refreshing ? "Refreshing…" : "Refresh"}
            </Text>
          </View>
        </Pressable>
      </View>
      {!!refreshError && (
        <Text accessibilityRole="alert" style={styles.error}>
          {refreshError}
        </Text>
      )}
      {showPlanning && creating && (
        <PlanningModeMenu onSelect={(kind) => {
          setCreating(false);
          router.push({ pathname: "/planning/create", params: { kind, sessionId: randomUUID() } });
        }} />
      )}
      {params.threadId &&
      !loading &&
      !decisions.some((item) => item.thread.id === params.threadId) ? (
        <Txt muted>
          This decision is unavailable or you no longer have access.
        </Txt>
      ) : null}
      {completedInvites.map((item) => (
        <Txt key={item.id}>{item.title} · Updated</Txt>
      ))}
      {selected ? (
        <View style={{ gap: 12 }}>
          <Button
            title="Back to requests"
            secondary
            onPress={() => setSelectedId(null)}
          />
          <Text style={styles.h2}>{selected.title}</Text>
          {selected.sourceLabel ? (
            <Txt muted>{selected.sourceLabel}</Txt>
          ) : null}
          {selectedBeaconId ? (
            <BeaconParticipation
              activityId={selectedBeaconId}
              stretch
              onOpen={() =>
                router.push({
                  pathname: "/activity/[id]",
                  params: { id: selectedBeaconId },
                })
              }
            />
          ) : null}
          {selected.actions.map((action) => (
            <Action
              key={action.id}
              title={action.label}
              disabled={selected.pending || action.disabled}
              run={async () => {
                if ((await action.onPress()) === false)
                  throw new Error("Invitation was not updated.");
                setCompletedInvites((rows) => [
                  ...rows,
                  { id: selected.id, title: selected.title },
                ]);
                setSelectedId(null);
              }}
            />
          ))}
        </View>
      ) : (
        <>
          {(query || decisions.length + scopedInvites.length + answered.length > 5) ? (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
              <View style={{ flex: 1 }}>
                <Field label="Search responses" placeholder="Search by title" value={query}
                  onChangeText={setQuery} returnKeyType="search" />
              </View>
              {!!query && <Button compact secondary title="Clear" onPress={() => setQuery("")} />}
            </View>
          ) : null}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, marginBottom: -6 }}
            contentContainerStyle={{ gap: 6 }}
          >
            {(showPlanning ? filters : (["All"] as const)).map((value) => (
              <NavigationFilterChip
                key={value}
                label={value}
                selected={filter === value}
                onPress={() => {
                  setFilter(value);
                  regroup();
                }}
              />
            ))}
          </ScrollView>
          {error ? (
            <Action title="Retry loading requests" secondary run={refresh} />
          ) : null}
          {loading && !decisions.length && !invitations.length ? (
            <Txt muted>Loading requests…</Txt>
          ) : (
            <View
              onLayout={(event) => {
                positions.current.list = event.nativeEvent.layout.y;
              }}
            >
              {inboxSections.map((section) => {
                const items = rows.filter(
                  (item) => sectionFor(item) === section && !mutedIds.has(item.thread.id),
                );
                if (!items.length) return null;
                return (
                  <View
                    key={section}
                    onLayout={(event) => {
                      positions.current.sections[section] =
                        event.nativeEvent.layout.y;
                    }}
                    style={{
                      gap: 6,
                      marginTop:
                        rows[0] && section === sectionFor(rows[0]) ? 10 : 18,
                    }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        section === "History" && sectionOpen[section]
                          ? "Hide history"
                          : section === "Needs Response"
                            ? "Open"
                            : section
                      }
                      accessibilityState={{ expanded: sectionOpen[section] }}
                      aria-expanded={sectionOpen[section]}
                      onPress={() =>
                        setSectionOpen((current) => ({
                          ...current,
                          [section]: !current[section],
                        }))
                      }
                      style={{
                        minHeight: 44,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        paddingHorizontal: 12,
                      }}
                    >
                      <Text
                        style={[
                          styles.label,
                          {
                            color: sectionOpen[section]
                              ? colors.ink
                              : colors.muted,
                          },
                        ]}
                      >
                        {section === "Needs Response" ? "Open" : section}
                      </Text>
                      <Text style={[styles.muted, { fontSize: 12 }]}>
                        {items.length}
                      </Text>
                      <View style={{ flex: 1 }} />
                      {sectionOpen[section] ? (
                        <ChevronDown size={16} color={colors.muted} />
                      ) : (
                        <RowChevron color={colors.muted} />
                      )}
                    </Pressable>
                    {(showAllRows ? items : sectionOpen[section] ? items.slice(0, 8) : []).map((item) => (
                      <View
                        key={item.thread.id}
                        style={{
                          display: sectionOpen[section] ? "flex" : "none",
                        }}
                        accessibilityElementsHidden={!sectionOpen[section]}
                        importantForAccessibility={
                          sectionOpen[section] ? "auto" : "no-hide-descendants"
                        }
                        onLayout={(event) => {
                          if (!sectionOpen[section]) return;
                          const rowY = event.nativeEvent.layout.y;
                          if (
                            params.threadId === item.thread.id &&
                            focusedLink.current !== item.thread.id
                          ) {
                            setTimeout(() => {
                              if (focusedLink.current === item.thread.id)
                                return;
                              focusedLink.current = item.thread.id;
                              setScrollRequest({
                                y:
                                  positions.current.list +
                                  (positions.current.sections[section] ?? 0) +
                                  rowY,
                                sequence: Date.now(),
                              });
                            }, 0);
                          }
                        }}
                      >
                        <DecisionRow
                          now={now}
                          onBeforeRespond={freezePlacement}
                          item={item}
                          expanded={expandedId === item.thread.id}
                          onExpand={() => {
                            freezePlacement();
                            setExpandedId((current) =>
                              current === item.thread.id
                                ? null
                                : item.thread.id,
                            );
                          }}
                        />
                      </View>
                    ))}
                  </View>
                );
              })}
              {mutedRows.length ? (
                <View style={{ gap: 6, marginTop: 18 }}>
                  <Txt muted>Muted · {mutedRows.length}</Txt>
                  {(showAllRows ? mutedRows : mutedRows.slice(0, 8)).map((item) => (
                    <View key={item.thread.id}><DecisionRow
                      now={now}
                      item={item}
                      expanded={expandedId === item.thread.id}
                      onBeforeRespond={freezePlacement}
                      onExpand={() => setExpandedId((current) => current === item.thread.id ? null : item.thread.id)}
                    />
                    </View>
                  ))}
                </View>
              ) : null}
              {showInvites
                ? invitations.map((item) =>
                    row(
                      item.id,
                      item.title,
                      item.sourceLabel,
                      "Awaiting response",
                      Bell,
                      () => setSelectedId(item.id),
                    ),
                  )
                : null}
            </View>
          )}
          {showInvites && answered.length ? (
            <View style={{ gap: 10, marginTop: 16 }}>
              <Text style={styles.h2}>Your Beacon responses</Text>
              {answered.map((activity) => (
                <View key={activity.id} style={[styles.card, { gap: 6 }]}>
                  <Text style={styles.body}>{activity.title}</Text>
                  <BeaconParticipation
                    activityId={activity.id}
                    onOpen={() =>
                      router.push({
                        pathname: "/activity/[id]",
                        params: { id: activity.id },
                      })
                    }
                  />
                  <Button
                    compact
                    secondary
                    title="Open Beacon"
                    onPress={() =>
                      router.push({
                        pathname: "/activity/[id]",
                        params: { id: activity.id },
                      })
                    }
                  />
                </View>
              ))}
            </View>
          ) : null}
          {!loading &&
          !error &&
          !refreshError &&
          !rows.length &&
          (!showInvites || (!invitations.length && !answered.length)) ? (
            search ? <Txt muted>No matching responses. Try another title or filter.</Txt> : <SemanticEmpty
              name="empty.responses"
              illustration="complete"
              density="section"
            />
          ) : null}
          <Button
            compact
            secondary
            title="Manage my decisions"
            onPress={() => router.push("/councils")}
          />
        </>
      )}
      </>}
    </Screen>
  );
}
