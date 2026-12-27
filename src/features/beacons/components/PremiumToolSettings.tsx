import { PlanChoice } from "@/src/features/plans/PlanPresentation";
import {
  Timer,
  Layers3,
  Play,
  Palette,
  Trophy,
  ListChecks,
  Plus,
  Trash2,
  BookmarkPlus,
  Check,
  RotateCcw,
  Search,
} from "lucide-react-native";
import { isBeaconModuleEnabled, canManageBeacon } from "../permissions";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { randomUUID } from "expo-crypto";
import type { Activity } from "@/src/shared/types";
import { useBeacon } from "@/src/shared/store";
import {
  Action,
  Button,
  Field,
  IconButton,
  Txt,
  useTheme,
} from "@/src/shared/ui";
import { useConfirmation } from "@/src/shared/Dialogs";
import { SegmentedControl } from "@/src/shared/design-system";
import {
  PlanningChoiceRow,
  PlanningDisclosure,
  PlanningToggle,
} from "@/src/features/planning/PlanningControls";
import { resolvePremiumFeature } from "@/src/shared/entitlements";
import { PremiumFeatureHint } from "@/src/features/profile/components/PremiumFeatureHint";
import { premiumAccessPresentation } from "@/src/features/profile/premiumPresentation";
import {
  canStartAdvancedFocus,
  toolFeature,
  validateToolSettings,
  type ToolKind,
  type ToolSettings,
} from "../premiumTools";
type SettingsKind = Extract<
  ToolKind,
  "focus" | "appearance" | "teams" | "council"
>;
const defaults: Record<SettingsKind, ToolSettings> = {
  focus: {
    steps: [
      { label: "Focus", minutes: 25 },
      { label: "Break", minutes: 5 },
    ],
  },
  appearance: { style: "standard", layout: "standard" },
  teams: {
    team_names: ["Team One", "Team Two"],
    score_steps: [{ label: "Point", points: 1 }],
  },
  council: { groups: [], explanations: false, readiness: false },
};
export function PremiumToolSettings({
  activity,
  threadId,
  kind,
  onStart,
}: {
  activity: Activity;
  threadId?: string;
  kind: SettingsKind;
  onStart?: (settings: ToolSettings) => void;
}) {
  const { data, userId } = useBeacon();
  const [open, setOpen] = useState(false);
  if (!userId || data.viewer_id !== userId) return null;
  const config = data.premium_tool_configs?.find(
    (t) =>
      t.kind === kind &&
      (threadId ? t.thread_id === threadId : t.activity_id === activity.id),
  );
  const thread = data.planning_threads.find((t) => t.id === threadId);
  const manager = threadId
    ? !!thread &&
      (thread.owner_id === userId || thread.coowner_ids.includes(userId))
    : canManageBeacon(data, activity, userId);
  const access = premiumAccessPresentation(
    data,
    toolFeature(kind, config?.settings ?? defaults[kind]),
    activity,
  );
  const section = {
    focus: {
      title: "Focus sequences",
      detail: "Set up work and break intervals",
      icon: Timer,
    },
    appearance: {
      title: "Appearance & layout",
      detail: "Choose a style and arrange your tools",
      icon: Palette,
    },
    teams: {
      title: "Team & scoring presets",
      detail: "Set up teams and scoring rules",
      icon: Trophy,
    },
    council: {
      title: "Council setups",
      detail: "Group options and prepare a decision",
      icon: ListChecks,
    },
  }[kind];
  return (
    <View style={{ gap: 8, alignSelf: "stretch" }}>
      {kind === "focus" &&
        config?.settings.steps &&
        canStartAdvancedFocus(data, activity, config.settings, userId) &&
        onStart && (
          <PlanChoice
            title={`Start ${config.settings.group || "saved focus sequence"}`}
            detail={`${config.settings.steps.length} intervals · ${config.settings.steps.reduce((total, step) => total + step.minutes, 0)} min`}
            icon={Play}
            onPress={() => onStart(config.settings)}
          />
        )}
      {manager && (
        <PlanChoice
          {...section}
          detail={
            access.available
              ? section.detail
              : `${section.detail} · ${access.label}`
          }
          expanded={open}
          onPress={() => setOpen(!open)}
        />
      )}
      {manager && open && (
        <Editor
          key={`${userId}:${data.demo_session_id ?? "live"}:${activity.id}:${kind}`}
          activity={activity}
          threadId={threadId}
          kind={kind}
          initial={config?.settings ?? defaults[kind]}
          revision={config?.revision ?? -1}
          close={() => setOpen(false)}
        />
      )}
    </View>
  );
}

const optionFeatures = {
  focus: "focus_groups",
  appearance: "layouts",
  teams: "team_rotation",
  council: "council_readiness",
} as const;

// Keep unfinished text intact until save, including an empty line or a partial number.
function fieldsFor(settings: ToolSettings) {
  return {
    names: (settings.team_names ?? settings.groups ?? []).join("\n"),
    rows: (settings.steps ?? settings.score_steps ?? []).map((row) => ({
      label: row.label,
      amount: String("minutes" in row ? row.minutes : row.points),
    })),
  };
}
function Editor({
  activity,
  threadId,
  kind,
  initial,
  revision,
  close,
}: {
  activity: Activity;
  threadId?: string;
  kind: SettingsKind;
  initial: ToolSettings;
  revision: number;
  close: () => void;
}) {
  const { data, act, userId } = useBeacon();
  const { colors, styles } = useTheme();
  const { requestConfirmation, confirmationDialog } = useConfirmation();
  const [s, set] = useState<ToolSettings>(initial);
  const [expectedRevision] = useState(revision);
  const [{ names, rows }, setFields] = useState(() => fieldsFor(initial));
  const [presetName, setPresetName] = useState("");
  const [query, setQuery] = useState("");
  const [showPresets, setShowPresets] = useState(false);
  const [presetMessage, setPresetMessage] = useState("");
  const changeRow = (index: number, change: Partial<(typeof rows)[number]>) =>
    setFields((prev) => ({
      ...prev,
      rows: prev.rows.map((row, i) =>
        i === index ? { ...row, ...change } : row,
      ),
    }));
  const feature = toolFeature(kind, s);
  const decision = resolvePremiumFeature(data, feature, activity);
  const pro = resolvePremiumFeature(
    data,
    optionFeatures[kind],
    activity,
  ).available;
  // A Squad can unlock this editor, but saving a private preset uses the member's own tier.
  const canSavePreset = resolvePremiumFeature(
    data,
    feature,
    undefined,
    true,
  ).available;
  const presets = (data.premium_presets ?? []).filter(
    (p) => p.owner_id === userId && p.kind === kind,
  );
  const matches = presets.filter((p) =>
    p.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const focus = kind === "focus";
  const settings = () => {
    const draft = { ...s };
    if (kind === "teams" || kind === "council") {
      const entries = names
        .split("\n")
        .map((name) => name.trim())
        .filter(Boolean);
      const label = kind === "teams" ? "team names" : "option groups";
      if (new Set(entries).size !== entries.length)
        throw new Error(`Choose distinct ${label}.`);
      if (kind === "teams") draft.team_names = entries;
      else draft.groups = entries;
    }
    if (focus || kind === "teams") {
      const steps = rows.map(({ label, amount }, index) => {
        const title = label.trim();
        const type = focus ? "interval" : "scoring rule";
        if (!title) throw new Error(`Name ${type} ${index + 1}.`);
        const max = focus ? 1440 : 1000;
        const value = Number(amount);
        if (!/^\d+$/.test(amount.trim()) || value < 1 || value > max)
          throw new Error(
            `Use 1–${max} ${focus ? "minutes" : "points"} for ${title}.`,
          );
        return { label: title, value };
      });
      if (focus) {
        draft.steps = steps.map(({ label, value }) => ({
          label,
          minutes: value,
        }));
        if (draft.group !== undefined) draft.group = draft.group.trim();
      } else {
        draft.score_steps = steps.map(({ label, value }) => ({
          label,
          points: value,
        }));
      }
    }
    return validateToolSettings(kind, draft);
  };
  return (
    <View style={{ gap: 14 }}>
      {confirmationDialog}
      <PremiumFeatureHint feature={feature} activity={activity} />
      {decision.available && (
        <>
          {!!presets.length && (
            <View style={{ gap: 8 }}>
              <PlanChoice
                title="Saved presets"
                detail={`${presets.length} saved · Apply to this draft`}
                icon={Layers3}
                expanded={showPresets}
                onPress={() => setShowPresets(!showPresets)}
              />
              {showPresets && (
                <>
                  <Field
                    label="Find a saved preset"
                    value={query}
                    onChangeText={setQuery}
                    leadingAdornment={<Search color={colors.muted} size={16} />}
                  />
                  {!matches.length && (
                    <Txt muted>No matching presets. Try another name.</Txt>
                  )}
                  {matches.slice(0, 8).map((p) => {
                    const access = premiumAccessPresentation(
                      data,
                      toolFeature(kind, p.settings),
                      activity,
                    );
                    return access.available ? (
                      <PlanChoice
                        key={p.id}
                        icon={Layers3}
                        title={p.title}
                        detail="Use this setup"
                        onPress={() => {
                          const next = { ...p.settings };
                          // Linked decisions are managed separately and never travel with presets.
                          if (kind === "council" && s.workflow)
                            next.workflow = s.workflow;
                          set(next);
                          setFields(fieldsFor(next));
                          setShowPresets(false);
                          setQuery("");
                          setPresetMessage(
                            `${p.title} applied. Save settings to keep your changes.`,
                          );
                        }}
                      />
                    ) : (
                      <Text key={p.id} style={styles.muted}>
                        {p.title} · {access.label}
                      </Text>
                    );
                  })}
                  {matches.length > 8 && (
                    <Txt muted>Search by name to narrow the results.</Txt>
                  )}
                </>
              )}
            </View>
          )}
          {!!presetMessage && (
            <Text accessibilityLiveRegion="polite" style={styles.muted}>
              {presetMessage}
            </Text>
          )}
          {(kind === "teams" || kind === "council") && (
            <Field
              label={
                kind === "teams"
                  ? "Team names · one per line"
                  : "Option groups · one per line"
              }
              multiline
              style={{ minHeight: 82 }}
              placeholder={
                kind === "teams" ? "Falcons\nOwls" : "Outdoors\nIndoors"
              }
              value={names}
              onChangeText={(value) =>
                setFields((prev) => ({ ...prev, names: value }))
              }
            />
          )}
          {(focus || kind === "teams") && (
            <View style={{ gap: 10 }}>
              {rows.map((row, index) => (
                <View
                  key={index}
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-end",
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Field
                      label={focus ? "Interval name" : "Scoring rule"}
                      accessibilityLabel={`${focus ? "Interval name" : "Scoring rule"} ${index + 1}`}
                      value={row.label}
                      maxLength={36}
                      placeholder={focus ? "Focus" : "Goal"}
                      onChangeText={(label) => changeRow(index, { label })}
                    />
                  </View>
                  <View style={{ width: 78 }}>
                    <Field
                      label={focus ? "Minutes" : "Points"}
                      accessibilityLabel={`${focus ? "Minutes" : "Points"} ${index + 1}`}
                      value={row.amount}
                      keyboardType="number-pad"
                      onChangeText={(amount) => changeRow(index, { amount })}
                    />
                  </View>
                  {rows.length > 1 && (
                    <IconButton
                      label={`Remove ${focus ? "interval" : "scoring rule"} ${index + 1}`}
                      onPress={() =>
                        setFields({
                          names,
                          rows: rows.filter((_, i) => i !== index),
                        })
                      }
                    >
                      <Trash2 color={colors.muted} size={17} />
                    </IconButton>
                  )}
                </View>
              ))}
              {rows.length < (focus ? 12 : 6) && (
                <Button
                  secondary
                  compact
                  icon={<Plus size={16} />}
                  title={focus ? "Add interval" : "Add scoring rule"}
                  onPress={() =>
                    setFields({
                      names,
                      rows: [...rows, { label: "", amount: focus ? "5" : "1" }],
                    })
                  }
                />
              )}
            </View>
          )}
          {focus && pro && (
            <View style={{ gap: 6 }}>
              <Field
                label="Session group · optional"
                value={s.group ?? ""}
                maxLength={60}
                onChangeText={(group) => set({ ...s, group })}
              />
              <PlanningToggle
                title="Keep a private summary"
                value={!!s.summary}
                onChange={(summary) => set({ ...s, summary })}
              />
            </View>
          )}
          {kind === "teams" && pro && (
            <PlanningToggle
              title="Rotate teams"
              description="Use these names for the next Beacon in your Plan."
              value={!!s.rotation}
              onChange={(rotation) => set({ ...s, rotation })}
            />
          )}
          {kind === "council" && (
            <View>
              <PlanningToggle
                title="Allow explanations"
                description="People can add a reason to their response."
                value={!!s.explanations}
                onChange={(explanations) => set({ ...s, explanations })}
              />
              {pro && (
                <PlanningToggle
                  title="Readiness checks"
                  value={!!s.readiness}
                  onChange={(readiness) => set({ ...s, readiness })}
                />
              )}
            </View>
          )}
          {kind === "appearance" && (
            <AppearanceOptions
              activity={activity}
              settings={s}
              onChange={set}
              pro={pro}
              sections={!!(data.is_demo || data.capabilities?.beacon_stories)}
            />
          )}
          <Action
            title="Save settings"
            icon={<Check size={17} />}
            feedback="success"
            run={async () => {
              await act("save_tool_config", {
                activity_id: threadId ? undefined : activity.id,
                thread_id: threadId,
                kind,
                settings: settings(),
                revision: expectedRevision,
              });
              close();
            }}
          />
          {canSavePreset && (
            <PlanningDisclosure
              title="Save as a personal preset"
              icon={<BookmarkPlus color={colors.primary} size={17} />}
            >
              <Field
                label="Preset name"
                value={presetName}
                maxLength={100}
                onChangeText={setPresetName}
              />
              <Action
                secondary
                compact
                title="Save personal preset"
                disabled={!presetName.trim()}
                run={async () => {
                  await act("save_tool_preset", {
                    id: randomUUID(),
                    kind,
                    title: presetName.trim(),
                    settings: settings(),
                  });
                  setPresetMessage(
                    `Saved “${presetName.trim()}” to your presets.`,
                  );
                  setPresetName("");
                }}
              />
            </PlanningDisclosure>
          )}
        </>
      )}
      {expectedRevision >= 0 && (
        <Button
          secondary
          compact
          title="Reset to standard"
          icon={<RotateCcw size={16} />}
          onPress={() =>
            requestConfirmation({
              title: "Reset to standard?",
              message:
                "This removes the saved settings for this tool. Your personal presets will stay available.",
              confirmLabel: "Reset settings",
              destructive: true,
              onConfirm: async () => {
                await act("clear_tool_config", {
                  activity_id: threadId ? undefined : activity.id,
                  thread_id: threadId,
                  kind,
                  revision: expectedRevision,
                });
                close();
              },
            })
          }
        />
      )}
    </View>
  );
}

function AppearanceOptions({
  activity,
  settings: s,
  onChange: set,
  pro,
  sections,
}: {
  activity: Activity;
  settings: ToolSettings;
  onChange: (settings: ToolSettings) => void;
  pro: boolean;
  sections: boolean;
}) {
  const { colors, tokens, styles } = useTheme();
  const tools = (
    [
      { id: "checklist", label: "Checklist" },
      { id: "journal", label: "Scratchboard" },
      { id: "focus", label: "Timer" },
      { id: "scoreboard", label: "Teams & scores" },
      { id: "music", label: "Songs" },
    ] as const
  ).filter((tool) => isBeaconModuleEnabled(activity, tool.id));
  const first = tools.find((tool) => tool.id === s.module_order?.[0]);
  const stylesByName = [
    { value: "standard", label: "Default", color: colors.primary },
    {
      value: "sunrise",
      label: "Sunrise",
      color: tokens.categories.Creative.color,
    },
    { value: "ocean", label: "Ocean", color: tokens.categories.Study.color },
  ] as const;
  return (
    <>
      <View style={{ gap: 6 }}>
        <Text style={styles.muted}>Beacon style</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {stylesByName.map(({ value, label, color }) => {
            const selected = (s.style ?? "standard") === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: selected }}
                onPress={() => set({ ...s, style: value })}
                style={{
                  flexGrow: 1,
                  flexBasis: 70,
                  minHeight: 58,
                  borderRadius: 10,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  padding: 5,
                  backgroundColor: color + "16",
                  borderWidth: 1,
                  borderColor: selected ? color : colors.border,
                }}
              >
                <View
                  style={{
                    backgroundColor: color,
                    borderRadius: 4,
                    height: 6,
                    width: 32,
                  }}
                />
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
                >
                  {selected && <Check size={13} color={colors.ink} />}
                  <Text
                    style={[
                      styles.body,
                      {
                        fontSize: 13,
                        flexShrink: 1,
                        fontWeight: selected ? "700" : "400",
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      {pro && (
        <View style={{ gap: 6 }}>
          <Text style={styles.muted}>Tool layout</Text>
          <SegmentedControl
            accessibilityLabel="Tool layout"
            options={
              [
                { value: "standard", label: "Default" },
                { value: "preparation", label: "Prep" },
                { value: "session", label: "Session" },
              ] as const
            }
            value={s.layout ?? "standard"}
            onChange={(layout) => {
              // An explicit order takes precedence over the layout on the Beacon.
              const draft = { ...s, layout };
              delete draft.module_order;
              set(draft);
            }}
          />
        </View>
      )}
      {tools.length > 1 && (
        <PlanningDisclosure
          title="First tool"
          summary={
            first?.label ??
            (s.layout === "session"
              ? "Timer and teams first"
              : s.layout === "preparation"
                ? "Checklist first"
                : "Based on the activity")
          }
        >
          <PlanningChoiceRow
            title="Follow layout"
            selected={!first}
            onSelect={() => {
              const draft = { ...s };
              delete draft.module_order;
              set(draft);
            }}
          />
          {tools.map((tool) => (
            <PlanningChoiceRow
              key={tool.id}
              title={tool.label}
              accessibilityLabel={`Lead with: ${tool.label}`}
              selected={first?.id === tool.id}
              onSelect={() =>
                set({
                  ...s,
                  module_order: [
                    tool.id,
                    ...(s.module_order ?? []).filter((id) => id !== tool.id),
                  ],
                })
              }
            />
          ))}
        </PlanningDisclosure>
      )}
      {pro && sections && (
        <PlanningDisclosure
          title="Activity sections"
          summary={
            s.sections?.length
              ? `${s.sections.length} of 6 sections`
              : "Add notes to the overview"
          }
        >
          {(s.sections ?? []).map((section) => (
            <View key={section.id} style={{ gap: 8 }}>
              <Field
                label="Activity section title"
                value={section.title}
                maxLength={80}
                onChangeText={(title) =>
                  set({
                    ...s,
                    sections: s.sections!.map((row) =>
                      row.id === section.id ? { ...row, title } : row,
                    ),
                  })
                }
              />
              <Field
                label="Activity section content"
                multiline
                value={section.body}
                maxLength={1000}
                onChangeText={(body) =>
                  set({
                    ...s,
                    sections: s.sections!.map((row) =>
                      row.id === section.id ? { ...row, body } : row,
                    ),
                  })
                }
              />
              <Button
                secondary
                title="Remove section"
                compact
                accessibilityLabel={`Remove section ${section.title}`}
                onPress={() =>
                  set({
                    ...s,
                    sections: s.sections!.filter(
                      (row) => row.id !== section.id,
                    ),
                  })
                }
              />
            </View>
          ))}
          <Button
            secondary
            compact
            icon={<Plus size={16} />}
            title="Add activity section"
            disabled={(s.sections?.length ?? 0) >= 6}
            onPress={() =>
              set({
                ...s,
                sections: [
                  ...(s.sections ?? []),
                  {
                    id: randomUUID(),
                    title: "Activity notes",
                    body: "",
                  },
                ],
              })
            }
          />
        </PlanningDisclosure>
      )}
    </>
  );
}
