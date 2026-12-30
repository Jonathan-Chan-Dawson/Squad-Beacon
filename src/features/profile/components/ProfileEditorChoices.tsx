import React, { memo, useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Button, Field } from "@/src/shared/ui";
import { Chip, useDesignTheme } from "@/src/shared/design-system";
import {
  IDENTITY_CATALOG,
  INTEREST_CATALOG,
} from "@/src/shared/interestCatalog";
import type { AspirationGoal } from "@/src/shared/types";

import { Search, X } from "lucide-react-native";

const interestIndex = INTEREST_CATALOG.map(group => ({
  category: group.name,
  items: group.subcategories.flatMap(sub => sub.interests),
}));

export const EditorInterests = memo(function EditorInterests({
  values,
  onChange,
  disabled,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  disabled: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(INTEREST_CATALOG[0].name);
  const [custom, setCustom] = useState("");
  const { colors } = useDesignTheme();
  const [limit, setLimit] = useState(8);
  const [customOpen, setCustomOpen] = useState(false);
  const [showSelected, setShowSelected] = useState(false);
  const needle = query.trim().toLocaleLowerCase();
  const choices = useMemo(() => {
    const items = interestIndex.flatMap(group => needle || group.category === category ? group.items : []);
    return [...new Set(items)].filter(interest => !needle || interest.toLocaleLowerCase().includes(needle));
  }, [category, needle]);
  const toggle = (value: string) =>
    onChange(
      values.includes(value)
        ? values.filter((item) => item !== value)
        : [...values, value],
    );
  return (
    <View style={{ gap: 12 }}>
      <Field
        label="Search interests"
        value={query}
        onChangeText={value => { setQuery(value); setLimit(8); }}
        placeholder="Hiking, pottery, live music…"
        leadingAdornment={<Search size={16} color={colors.textSecondary} />}
        editable={!disabled}
      />
      {values.length > 0 && !needle && (
        <View style={{ gap: 4 }}>
          <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: "600" }}>
            {values.length} selected
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
            {(showSelected ? values : values.slice(0, 5)).map(value => (
              <Chip key={value} label={value} selected disabled={disabled}
                icon={<X size={13} color={colors.accent} />} style={{ maxWidth: "100%", borderBottomWidth: 0 }}
                accessibilityLabel={`Remove ${value} interest`} onPress={() => toggle(value)} />
            ))}
            {values.length > 5 && (
              <Chip label={showSelected ? "Show fewer" : `+${values.length - 5} more`}
                onPress={() => setShowSelected(!showSelected)} />
            )}
          </View>
        </View>
      )}
      {!needle && (
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
          {INTEREST_CATALOG.map((group) => (
            <Chip
              key={group.name}
              label={group.name}
              selected={category === group.name}
              disabled={disabled}
              onPress={() => { setCategory(group.name); setLimit(8); }}
            />
          ))}
        </ScrollView>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
        {choices.slice(0, limit).map((value) => (
          <Chip
            key={value}
            label={value}
            style={{ maxWidth: "100%", borderBottomWidth: 0, backgroundColor: values.includes(value) ? colors.surfaceSelected : colors.surface }}
            selected={values.includes(value)}
            accessibilityLabel={`${values.includes(value) ? "Remove" : "Choose"} ${value} interest`}
            disabled={disabled}
            onPress={() => toggle(value)}
          />
        ))}
      </View>
      {choices.length > limit && (
        <Button title="More interests" secondary compact onPress={() => setLimit(limit + 12)} />
      )}
      {!choices.length && <Text style={{ color: colors.textSecondary }}>No matches yet.</Text>}
      <Button title={customOpen ? "Hide custom interest" : "Add your own interest"} secondary compact
        disabled={disabled} onPress={() => {
          if (!customOpen && !custom && needle) setCustom(query.trim().slice(0, 80));
          setCustomOpen(!customOpen);
        }} />
      {customOpen && (
        <>
          <Field label="Custom interest" value={custom} onChangeText={setCustom} maxLength={80} editable={!disabled} />
          <Button title="Add interest" disabled={disabled || !custom.trim()}
            onPress={() => {
              const value = custom.trim();
              if (value && !values.includes(value)) onChange([...values, value]);
              setCustom("");
              setQuery("");
              setCustomOpen(false);
              setLimit(8);
            }} />
        </>
      )}
    </View>
  );
});

export function EditorIdentity({
  values,
  onChange,
  disabled,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  disabled: boolean;
}) {
  const [group, setGroup] = useState(IDENTITY_CATALOG[0].name);
  const [custom, setCustom] = useState("");
  const toggle = (value: string) =>
    onChange(
      values.includes(value)
        ? values.filter((item) => item !== value)
        : [...values, value],
    );
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {values.map((value) => (
          <Chip
            key={value}
            label={value}
            selected
            disabled={disabled}
            accessibilityLabel={`Remove ${value} identity badge`}
            onPress={() => toggle(value)}
          />
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {IDENTITY_CATALOG.map((item) => (
          <Chip
            key={item.name}
            label={item.name}
            selected={group === item.name}
            disabled={disabled}
            onPress={() => setGroup(item.name)}
          />
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {IDENTITY_CATALOG.find((item) => item.name === group)?.tags.map(
          (tag) => {
            const value = `${group}: ${tag}`;
            return (
              <Chip
                key={value}
                label={tag}
                selected={values.includes(value)}
                disabled={
                  disabled || (!values.includes(value) && values.length >= 50)
                }
                onPress={() => toggle(value)}
              />
            );
          },
        )}
      </View>
      <Field
        label="Custom identity badge"
        value={custom}
        onChangeText={setCustom}
        maxLength={60}
        editable={!disabled}
      />
      <Button
        title="Add identity badge"
        secondary
        disabled={disabled || !custom.trim() || values.length >= 50}
        onPress={() => {
          const value = custom.trim();
          if (value && !values.includes(value)) onChange([...values, value]);
          setCustom("");
        }}
      />
    </View>
  );
}

export function EditorAspirations({
  values,
  onChange,
  disabled,
}: {
  values: AspirationGoal[];
  onChange: (values: AspirationGoal[]) => void;
  disabled: boolean;
}) {
  const { colors } = useDesignTheme();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Fitness");
  const [target, setTarget] = useState(3);
  const update = (id: string, changes: Partial<AspirationGoal>) =>
    onChange(
      values.map((goal) => (goal.id === id ? { ...goal, ...changes } : goal)),
    );
  const targetPicker = (
    value: number,
    onPick: (value: number) => void,
    label: string,
  ) => (
    <View
      accessibilityLabel={label}
      style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
    >
      {[1, 2, 3, 4, 5, 6, 7].map((number) => (
        <Chip
          key={number}
          label={String(number)}
          selected={value === number}
          accessibilityLabel={`${label}: ${number} per week`}
          disabled={disabled}
          onPress={() => onPick(number)}
        />
      ))}
    </View>
  );
  return (
    <View style={{ gap: 16 }}>
      {values.map((goal) => (
        <View
          key={goal.id}
          style={{
            gap: 10,
            padding: 12,
            borderRadius: 20,
            backgroundColor: colors.surfaceRaised,
          }}
        >
          <Field
            label="Aspiration title"
            value={goal.title}
            onChangeText={(value) => update(goal.id, { title: value })}
            maxLength={100}
            editable={!disabled}
          />
          <Text style={{ color: colors.textSecondary, fontSize: 16 }}>
            Weekly target
          </Text>
          {targetPicker(
            goal.target_per_week,
            (value) => update(goal.id, { target_per_week: value }),
            `Weekly target for ${goal.title}`,
          )}
          <Button
            title={`Remove ${goal.title || "aspiration"}`}
            secondary
            compact
            disabled={disabled}
            onPress={() =>
              onChange(values.filter((item) => item.id !== goal.id))
            }
          />
        </View>
      ))}
      <Field
        label="New aspiration"
        value={title}
        onChangeText={setTitle}
        maxLength={100}
        editable={!disabled}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {["Fitness", "Study", "Gaming", "Creative", "Social", "Other"].map(
          (value) => (
            <Chip
              key={value}
              label={value}
              selected={category === value}
              disabled={disabled}
              onPress={() => setCategory(value)}
            />
          ),
        )}
      </View>
      <Text style={{ color: colors.textSecondary, fontSize: 16 }}>
        Times per week
      </Text>
      {targetPicker(target, setTarget, "New aspiration target")}
      <Button
        title="Add aspiration"
        secondary
        disabled={disabled || !title.trim() || values.length >= 20}
        onPress={() => {
          onChange([
            ...values,
            {
              id: `aspiration-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
              title: title.trim(),
              category,
              target_per_week: target,
            },
          ]);
          setTitle("");
        }}
      />
    </View>
  );
}
