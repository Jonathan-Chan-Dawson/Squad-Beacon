import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { canOpenSquadProfile } from "@/src/features/people/squadProfile";
import { canReadOrganization } from "@/src/features/organizations/domain";
import { planningKindLabels } from "@/src/features/planning/planningLabels";
import type { PlanningThread } from "@/src/features/planning/types";
import { matchesSearch } from "@/src/shared/search";
import { useBeacon } from "@/src/shared/store";
import type { Activity } from "@/src/shared/types";
import { Button, Chips, Empty, Field, useTheme } from "@/src/shared/ui";
import { ArrowDownAZ, SlidersHorizontal } from "lucide-react-native";
import { useNow } from "@/src/shared/useNow";
import { CommunityActivityRow } from "./CommunityActivityRow";

const dates = ["Any date", "Today", "Next 7 days"] as const;
const allCategories = "All categories";
const allGroups = "All groups";

/** Callers select scheduled events, history and decisions under their own access rules. */
export function CommunityActivityList({
  activities, threads = [],
}: {
  activities: Activity[];
  threads?: PlanningThread[];
}) {
  const { data, userId } = useBeacon();
  const { styles, colors } = useTheme();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [date, setDate] = useState<(typeof dates)[number]>("Any date");
  const [category, setCategory] = useState(allCategories);
  const [group, setGroup] = useState(allGroups);
  const [expanded, setExpanded] = useState(false);
  const [byTitle, setByTitle] = useState(false);
  const [shown, setShown] = useState({ next: 12, decisions: 8, past: 8 });
  function more(section: keyof typeof shown, total: number) {
    const left = total - shown[section];
    return left > 0 && <Button secondary compact title={`Show more · ${left} left`}
      onPress={() => setShown(value => ({ ...value, [section]: value[section] + 12 }))} />;
  }
  if (!userId || data.viewer_id !== userId) return null;

  const events = activities.filter(item => item.mode !== "solo");
  if (!events.length && !threads.length) return (
    <Empty title="Nothing planned yet" body="Shared Beacons will appear here." />
  );
  const groupNames = new Map<string, string>();
  for (const { audience, audience_id: id } of [...events, ...threads]) {
    if (!id || groupNames.has(id)) continue;
    const name = audience === "squad" && canOpenSquadProfile(data, id, userId)
      ? data.squads.find(item => item.id === id)?.name
      : audience === "organization" && canReadOrganization(data, id, userId)
        ? data.organizations.find(item => item.id === id)?.name
        : undefined;
    if (name) groupNames.set(id, name);
  }
  const groups = [allGroups, ...new Set(groupNames.values())];
  const categories = [allCategories, ...new Set([
    ...events.map(item => item.category),
    ...threads.flatMap(item => item.payload ? [item.payload.category] : []),
  ])];
  const selectedGroup = groups.length > 2 && groups.includes(group) ? group : allGroups;
  const selectedCategory = categories.includes(category) ? category : allCategories;
  const count = [date !== "Any date", selectedCategory !== allCategories, selectedGroup !== allGroups].filter(Boolean).length;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + (date === "Today" ? 1 : 7));
  function matches(item: Activity | PlanningThread) {
    const beacon = "starts_at" in item;
    const from = Date.parse(beacon ? item.starts_at : item.deadline_at);
    const until = beacon ? Date.parse(item.ends_at) : from + 1;
    const name = groupNames.get(item.audience_id ?? "");
    const kind = beacon ? item.category : item.payload?.category;
    return (date === "Any date" || (from < end.getTime() && until > start.getTime())) &&
      (selectedGroup === allGroups || selectedGroup === name) &&
      (selectedCategory === allCategories || selectedCategory === kind) &&
      matchesSearch(query, item.title, beacon ? item.description ?? "" : item.body,
        beacon ? "Beacon" : planningKindLabels[item.kind], kind ?? "", name ?? "");
  }
  const upcoming: Activity[] = [];
  const history: Activity[] = [];
  for (const event of events.filter(matches)) {
    if (event.status === "scheduled" && Date.parse(event.ends_at) > now) upcoming.push(event);
    else history.push(event);
  }
  const compareName = (a: Activity | PlanningThread, b: Activity | PlanningThread) =>
    byTitle ? a.title.localeCompare(b.title) : 0;
  upcoming.sort((a, b) => compareName(a, b) || Date.parse(a.starts_at) - Date.parse(b.starts_at));
  history.sort((a, b) => compareName(a, b) || Date.parse(b.starts_at) - Date.parse(a.starts_at));
  const decisions = threads.filter(matches).sort((a, b) =>
    compareName(a, b) || Date.parse(a.deadline_at) - Date.parse(b.deadline_at));
  const row = (activity: Activity) => <CommunityActivityRow key={activity.id} activity={activity} />;
  return (
    <View style={{ gap: 10 }}>
      <Field label="Search activity" placeholder="Title, category or group" value={query} onChangeText={setQuery} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
          onPress={() => setExpanded(!expanded)}
          style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <SlidersHorizontal size={16} color={colors.primary} />
          <Text style={styles.label}>{count ? `Filters · ${count}` : "Filters"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={byTitle ? "Sort by time" : "Sort by title"}
          onPress={() => setByTitle(!byTitle)}
          style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <ArrowDownAZ size={16} color={colors.primary} />
          <Text style={styles.label}>{byTitle ? "Title" : "Time"}</Text>
        </Pressable>
        {(!!query || count > 0) && <Pressable accessibilityRole="button"
          onPress={() => { setDate("Any date"); setGroup(allGroups); setCategory(allCategories); setQuery(""); }}
          style={{ marginLeft: "auto", minHeight: 44, justifyContent: "center" }}>
          <Text style={[styles.label, { color: colors.primary }]}>Clear</Text>
        </Pressable>}
      </View>
      {expanded && <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Chips options={dates} value={date} onChange={setDate} accessibilityPrefix="Date" />
      </ScrollView>
      {categories.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chips options={categories} value={selectedCategory} onChange={setCategory} accessibilityPrefix="Category" />
        </ScrollView>
      )}
      {groups.length > 2 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chips options={groups} value={selectedGroup} onChange={setGroup} accessibilityPrefix="Group" />
        </ScrollView>
      )}
      </>}
      {upcoming.length > 0 && <Text style={styles.h2}>Live & upcoming</Text>}
      {upcoming.slice(0, shown.next).map(row)}
      {more("next", upcoming.length)}
      {decisions.length > 0 && <Text style={styles.h2}>Open decisions</Text>}
      {decisions.slice(0, shown.decisions).map(thread => (
        <Pressable key={thread.id} accessibilityRole="button" style={styles.card}
          onPress={() => router.push({ pathname: "/council/[id]", params: { id: thread.id } })}>
          <Text style={[styles.label, { color: colors.green }]}>
            {planningKindLabels[thread.kind]} · Closes {new Date(thread.deadline_at).toLocaleString(undefined, {
              month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
            })}
          </Text>
          <Text style={styles.h2}>{thread.title}</Text>
          {!!thread.body && <Text style={styles.muted} numberOfLines={2}>{thread.body}</Text>}
        </Pressable>
      ))}
      {more("decisions", decisions.length)}
      {history.length > 0 && <Text style={styles.h2}>Activity history</Text>}
      {history.slice(0, shown.past).map(row)}
      {more("past", history.length)}
      {!upcoming.length && !history.length && !decisions.length && (
        <Empty title="No matching activity" body="Try another search or clear a filter." />
      )}
    </View>
  );
}
