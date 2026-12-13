import { ListChecks, SlidersHorizontal, UsersRound } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useBeacon } from "@/src/shared/store";
import { Button, Field, useTheme } from "@/src/shared/ui";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import { CommunityAvatar } from "./CommunityAvatar";
import { PrivateListAvatar } from "./PrivateListAvatar";
import { PrivateListsSheet } from "./PrivateListsSheet";
import { SocialChoiceRow } from "@/src/shared/SocialChoiceRow";
import { filteredFriendIds } from "../friendGroupFilters";
import {
  recipientCategory,
  recipientKey,
  selectableSocialGroups,
  filteredFriendSelection,
  type SocialRecipient,
} from "../socialSelection";
import type { PeopleListSelection } from "../privateLists";

type Category =
  | "Friends"
  | "Private Lists"
  | "Squads"
  | "Organizations"
  | "Networks"
  | "Selected";
/** Browsing a list or group leaves recipients unchanged until a selection action. */
export function FriendFilterSelector({
  selected,
  onChange,
  disabled = false,
  eligibleIds,
  maxSelected,
  selectionLabel = "Select",
  bulk = false,
  compactFilters = false,
}: {
  selected: SocialRecipient[];
  onChange(rows: SocialRecipient[]): void;
  disabled?: boolean;
  eligibleIds?: readonly string[];
  maxSelected?: number;
  selectionLabel?: string;
  bulk?: boolean;
  compactFilters?: boolean;
}) {
  const { data, userId } = useBeacon();
  const { colors, styles } = useTheme();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("Friends");
  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<PeopleListSelection>("friends");
  const [manage, setManage] = useState(false);
  const [shown, setShown] = useState(30);
  const [groupShown, setGroupShown] = useState(8);
  const [bulkAdded, setBulkAdded] = useState<string[]>([]);
  const groups = selectableSocialGroups(data, userId);
  const lists =
    data.viewer_id === userId
      ? data.lists.filter((row) => row.owner_id === userId)
      : [];
  const selectedIds = selected
    .filter((row) => row.kind === "friend")
    .map((row) => row.id);
  const selectedSet = new Set(selectedIds);
  const eligibleSet = eligibleIds ? new Set(eligibleIds) : null;
  const effectiveList =
    listFilter.startsWith("custom:") &&
    !lists.some((row) => `custom:${row.id}` === listFilter)
      ? "friends"
      : listFilter;
  const ids = filteredFriendIds(data, userId, {
    list: category === "Friends" ? effectiveList : "friends",
    selected: category === "Selected" ? selectedIds : undefined,
  });
  const search = query.trim().toLocaleLowerCase();
  const eligiblePeople = (allowed: Set<string>, matchSearch = true) =>
    data.profiles
      .filter(
        (person) =>
          allowed.has(person.id) &&
          (!eligibleSet || eligibleSet.has(person.id)) &&
          (!matchSearch ||
            `${person.name} ${person.username}`
              .toLocaleLowerCase()
              .includes(search)),
      )
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const people = eligiblePeople(ids);
  const directoryMode = [
    "Private Lists",
    "Squads",
    "Organizations",
    "Networks",
  ].includes(category);
  const categories: Category[] = [
    "Friends",
    "Private Lists",
    ...(["Squads", "Organizations", "Networks"] as const).filter((value) =>
      groups.some((row) => recipientCategory[row.kind] === value),
    ),
    "Selected",
  ];
  const changeCategory = (value: Category) => {
    setCategory(value);
    setGroupKey(null);
    setQuery("");
    setShown(30);
  };
  const tab = (label: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 44,
        minWidth: 44,
        paddingHorizontal: 10,
        justifyContent: "center",
        borderRadius: 8,
        backgroundColor: active ? colors.lime : "transparent",
        borderBottomWidth: 2,
        borderBottomColor: active ? colors.green : "transparent",
      }}
    >
      <Text
        style={{ color: active ? colors.green : colors.muted, fontSize: 14 }}
      >
        {label}
      </Text>
    </Pressable>
  );
  const directory = (
    category === "Private Lists"
      ? lists.map((row) => ({
          key: `list:${row.id}`,
          name: row.name,
          icon: <PrivateListAvatar id={row.id} name={row.name} />,
          members: filteredFriendIds(data, userId, {
            list: `custom:${row.id}`,
          }),
        }))
      : groups
          .filter((row) => recipientCategory[row.kind] === category)
          .map((row) => ({
            key: recipientKey(row),
            name: row.name,
            icon: <CommunityAvatar type={row.kind} size={32} />,
            members: filteredFriendIds(data, userId, { group: row }),
          }))
  ).filter(
    (row) =>
      row.name.toLocaleLowerCase().includes(search) ||
      eligiblePeople(row.members).length > 0,
  );
  const expandedGroup = directoryMode
    ? directory.find((row) => row.key === groupKey)
    : undefined;
  const bulkPeople = expandedGroup
    ? eligiblePeople(
        expandedGroup.members,
        !expandedGroup.name.toLocaleLowerCase().includes(search),
      )
    : directoryMode
      ? []
      : people;
  const filteredIds = new Set(bulkPeople.map((person) => person.id));
  const bulkSelection = filteredFriendSelection(
    selectedIds,
    [...filteredIds],
    maxSelected,
  );
  const bulkOverLimit = !bulkSelection.allowed;
  const undoIds = new Set(bulkAdded.filter((id) => selectedSet.has(id)));
  const selectedInFilter = selectedIds.filter((id) =>
    filteredIds.has(id),
  ).length;
  const filterLabel =
    category === "Friends"
      ? effectiveList === "favorites"
        ? "Favorites"
        : (lists.find((row) => `custom:${row.id}` === effectiveList)?.name ??
          "All Friends")
      : category;
  const bulkControls =
    bulk && category !== "Selected" && filteredIds.size > 0 ? (
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button
            compact
            secondary
            title={`Select all matching (${filteredIds.size})`}
            disabled={
              disabled || bulkOverLimit || selectedInFilter === filteredIds.size
            }
            onPress={() => {
              setBulkAdded([...filteredIds].filter((id) => !selectedSet.has(id)));
              onChange(bulkSelection.ids.map((id) => ({ kind: "friend", id })));
            }}
          />
          {selectedInFilter > 0 && (
            <Button
              compact
              secondary
              title="Deselect all here"
              disabled={disabled}
              onPress={() => {
                setBulkAdded((ids) => ids.filter((id) => !filteredIds.has(id)));
                onChange(selected.filter((row) => !filteredIds.has(row.id)));
              }}
            />
          )}
        </View>
        {bulkOverLimit && (
          <Text style={styles.muted}>
            Choose up to {maxSelected} friends. Narrow this filter or select
            people individually.
          </Text>
        )}
      </View>
    ) : null;
  const renderPerson = (
    person: (typeof data.profiles)[number],
    compact = false,
  ) => {
    const checked = selectedSet.has(person.id);
    return (
      <SocialChoiceRow
        key={person.id}
        label={person.name}
        accessibilityLabel={`${selectionLabel} ${person.name}`}
        icon={<ProfileAvatar profile={person} size={compact ? 28 : 32} />}
        compact={compact}
        selected={checked}
        disabled={
          disabled ||
          (!checked && maxSelected != null && selectedIds.length >= maxSelected)
        }
        onPress={() => {
          if (undoIds.has(person.id)) setBulkAdded((ids) => ids.filter((id) => id !== person.id));
          onChange(
            checked
              ? selected.filter(
                  (row) => row.kind === "friend" && row.id !== person.id,
                )
              : [
                  ...selected.filter((row) => row.kind === "friend"),
                  { kind: "friend", id: person.id },
                ],
          );
        }}
      />
    );
  };
  if (manage)
    return (
      <PrivateListsSheet
        inline
        visible
        onClose={() => setManage(false)}
        onSelect={(value) => {
          setListFilter(value);
          changeCategory("Friends");
          setManage(false);
        }}
      />
    );
  return (
    <View testID="social-selector" style={{ gap: 8 }}>
      <Field
        label={compactFilters ? "Search friends" : "Search people and groups"}
        value={query}
        onChangeText={(value) => {
          setQuery(value);
          setShown(30);
        }}
        editable={!disabled}
        placeholder={directoryMode ? "Search groups" : "Search friends"}
      />
      {compactFilters && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button
            compact
            secondary
            icon={<SlidersHorizontal size={16} color={colors.primary} />}
            title={filtersOpen ? "Hide filters" : "Filter"}
            disabled={disabled}
            onPress={() => setFiltersOpen(!filtersOpen)}
          />
          {!filtersOpen && (
            <Button
              compact
              secondary
              icon={<ListChecks size={16} color={colors.primary} />}
              title="Private Lists"
              disabled={disabled}
              onPress={() => {
                changeCategory("Private Lists");
                setFiltersOpen(true);
              }}
            />
          )}
          <Button
            compact
            secondary={category !== "Selected"}
            icon={<UsersRound size={16} color={category === "Selected" ? colors.bg : colors.primary} />}
            title={`Selected · ${selectedIds.length}`}
            disabled={disabled}
            onPress={() => changeCategory(category === "Selected" ? "Friends" : "Selected")}
          />
        </View>
      )}
      {(!compactFilters || filtersOpen) && <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 4 }}
      >
        {categories.filter(value => !compactFilters || value !== "Selected").map((value) =>
          tab(
            value === "Selected" ? `Selected · ${selectedIds.length}` : value,
            category === value,
            () => changeCategory(value),
          ),
        )}
      </ScrollView>
      {(category === "Friends" || category === "Private Lists") && (
        <View testID="friends-private-lists" style={{ gap: 4 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={styles.muted}>Friends filters · Private Lists</Text>
            <Button
              compact
              secondary
              title="Manage"
              accessibilityLabel="Manage Private Lists"
              disabled={disabled}
              onPress={() => setManage(true)}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {tab(
              "All Friends",
              category === "Friends" && effectiveList === "friends",
              () => {
                setListFilter("friends");
                changeCategory("Friends");
              },
            )}
            {tab(
              "Favorites",
              category === "Friends" && effectiveList === "favorites",
              () => {
                setListFilter("favorites");
                changeCategory("Friends");
              },
            )}
            {lists.map((row) =>
              tab(
                row.name,
                category === "Friends" && effectiveList === `custom:${row.id}`,
                () => {
                  setListFilter(`custom:${row.id}`);
                  changeCategory("Friends");
                },
              ),
            )}
          </ScrollView>
        </View>
      )}
      </>}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <Text accessibilityLiveRegion="polite" style={styles.muted}>
          {selectedIds.length} selected ·{" "}
          {expandedGroup
            ? `${expandedGroup.name} · ${filteredIds.size} matching ${filteredIds.size === 1 ? "friend" : "friends"}`
            : directoryMode
            ? `Open a ${category === "Private Lists" ? "list" : "group"} to choose friends.`
            : `${filterLabel} · ${people.length} eligible friends`}
        </Text>
        {bulk && undoIds.size > 0 && (
          <Button
            compact
            secondary
            title="Undo select all"
            disabled={disabled}
            onPress={() => {
              setBulkAdded([]);
              onChange(selected.filter((row) => row.kind !== "friend" || !undoIds.has(row.id)));
            }}
          />
        )}
        {bulk && selectedIds.length > 0 && (
          <Button
            compact
            secondary
            title="Clear selection"
            disabled={disabled}
            onPress={() => {
              setBulkAdded([]);
              onChange([]);
            }}
          />
        )}
      </View>
      {maxSelected != null && selectedIds.length >= maxSelected && (
        <Text style={styles.muted}>
          Choose up to {maxSelected} friends. Remove someone to add another.
        </Text>
      )}
      {!directoryMode && bulkControls}
      {directoryMode
        ? directory.slice(0, shown).map((row) => {
            const expanded = expandedGroup?.key === row.key;
            const members = expanded ? bulkPeople : [];
            return (
              <View
                key={row.key}
                style={
                  expanded
                    ? {
                        backgroundColor: colors.lime,
                        borderWidth: 1,
                        borderColor: colors.line,
                        borderRadius: 12,
                        paddingHorizontal: 6,
                      }
                    : undefined
                }
              >
                <SocialChoiceRow
                  label={row.name}
                  accessibilityLabel={`Filter friends in ${row.name}`}
                  icon={row.icon}
                  browse
                  expanded={expanded}
                  disabled={disabled}
                  detail={
                    bulk ? "Choose friends or select all" : "Choose friends"
                  }
                  onPress={() => {
                    setGroupKey(expanded ? null : row.key);
                    setGroupShown(8);
                  }}
                />
                {expanded && (
                  <View style={{ paddingLeft: 16, paddingBottom: 8 }}>
                    {bulkControls}
                    {members
                      .slice(0, groupShown)
                      .map((person) => renderPerson(person, true))}
                    {members.length > groupShown && (
                      <Button
                        compact
                        secondary
                        title="Show more friends"
                        onPress={() => setGroupShown(groupShown + 8)}
                      />
                    )}
                    {!members.length && (
                      <Text style={[styles.muted, { paddingVertical: 12 }]}>
                        No eligible friends in this group.
                      </Text>
                    )}
                  </View>
                )}
              </View>
            );
          })
        : people.slice(0, shown).map((person) => renderPerson(person))}
      {(directoryMode ? directory.length : people.length) > shown && (
        <Button
          compact
          secondary
          title="Show more"
          onPress={() => setShown((value) => value + 30)}
        />
      )}
      {(directoryMode ? !directory.length : !people.length) && (
        <Text style={[styles.muted, { paddingVertical: 12 }]}>
          No eligible friends or groups match. Try another filter.
        </Text>
      )}
    </View>
  );
}
