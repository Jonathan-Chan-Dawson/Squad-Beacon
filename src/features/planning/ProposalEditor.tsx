import { CreationTitle } from "@/src/features/beacons/components/CreationControls";
import { RowChevron } from "@/src/shared/RowChevron";
import { PlanningEditor } from "./PlanningEditor";
import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import DateField from "@/components/DateField";
import { Action, Chips, Field, Txt, useTheme } from "@/src/shared/ui";
import { useNow } from "@/src/shared/useNow";
import {
  searchBeaconTemplates,
  templates,
  type BeaconTemplate,
} from "@/src/shared/templates";
import type { Category } from "@/src/shared/types";
import { makeCouncilProposalDraft, validateCouncilProposal } from "./domain";
import type { BeaconDraft, PlanningThread } from "./types";
import { ArrowLeft, Pencil, Plus, Search } from "lucide-react-native";
import { ActionRow, MenuGroup } from "@/src/shared/ContextMenu";
import { BeaconIcon } from "@/src/features/beacons/components/BeaconIcon";

const categories: Category[] = [
  "Fitness",
  "Study",
  "Gaming",
  "Creative",
  "Social",
  "Other",
];
const quickRecipes = templates
  .filter((recipe): recipe is BeaconTemplate & { id: string } => !!recipe.id)
  .slice(0, 3);

function coordinate(value: string) {
  return value.trim() ? Number(value) : null;
}

export function ProposalEditor({
  thread,
  visible,
  onClose,
  onSave,
  inline = false,
  onOpenBeaconEditor,
}: {
  inline?: boolean;
  onOpenBeaconEditor?: () => void;
  thread: PlanningThread;
  visible: boolean;
  onClose: () => void;
  onSave: (draft: BeaconDraft) => Promise<unknown>;
}) {
  const { styles, colors } = useTheme();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<BeaconDraft | null>(null);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [advancedVisible, setAdvancedVisible] = useState(false);
  const results = useMemo(
    () => (query.trim() ? searchBeaconTemplates(query).slice(0, 8) : []),
    [query],
  );

  function close(clear = false) {
    setAdvancedVisible(false);
    if (clear) {
      setDraft(null);
      setQuery("");
      setLatitude("");
      setLongitude("");
    }
    onClose();
  }

  function selectRecipe(recipe: BeaconTemplate) {
    const selected = makeCouncilProposalDraft(thread, recipe, now);
    setDraft(selected);
    setLatitude("");
    setLongitude("");
  }

  function editedDraft(): BeaconDraft {
    if (!draft) throw new Error("Choose an activity idea first.");
    return {
      ...draft,
      latitude: coordinate(latitude),
      longitude: coordinate(longitude),
      audience: thread.audience,
      audience_id: thread.audience_id,
    };
  }

  async function saveSelected() {
    const payload = editedDraft();
    validateCouncilProposal(thread, payload, now);
    await onSave(payload);
    close(true);
  }

  return (
    <>
      <PlanningEditor
        inline={inline}
        title="Add a beacon option"
        visible={visible && !advancedVisible}
        onClose={() => close()}
      >
        {onOpenBeaconEditor ? (
          <ActionRow
            label="Use Beacon editor"
            icon={<Pencil size={17} color={colors.muted} />}
            trailing={<RowChevron color={colors.muted} />}
            onPress={() => {
              close();
              onOpenBeaconEditor();
            }}
          />
        ) : null}
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={styles.label}>Quick add</Text>
          {quickRecipes.map((recipe) => (
            <Action
              key={recipe.id}
              accessibilityLabel={`Quick add ${recipe.label} - ${recipe.minutes} min`}
              title={`${recipe.label} · ${recipe.minutes} min`}
              icon={<Plus size={16} color={colors.accent} />}
              compact
              secondary
              run={() =>
                onSave(makeCouncilProposalDraft(thread, recipe, now)).then(
                  () => {
                    close(true);
                  },
                )
              }
            />
          ))}
        </View>
        <Field
          label="Search activity ideas"
          leadingAdornment={<Search size={17} color={colors.muted} />}
          value={query}
          onChangeText={setQuery}
          placeholder="Try birdwatching, dinner, or study"
        />
        {query.trim() && <MenuGroup>
          {results.map((recipe) => (
            <ActionRow
              key={recipe.id}
              selected={draft?.title === recipe.title}
              label={recipe.title}
              accessibilityLabel={`Select ${recipe.title}, ${recipe.minutes} minutes, ${recipe.category}`}
              detail={`${recipe.category} · ${recipe.minutes} min`}
              icon={<BeaconIcon category={recipe.category} size={22} />}
              trailing={<RowChevron color={colors.muted} />}
              onPress={() => selectRecipe(recipe)}
            />
          ))}
          {results.length === 0 && (
            <Txt muted>No matching ideas. Try a shorter search.</Txt>
          )}
        </MenuGroup>}
        {draft ? (
          <View style={{ gap: 8 }}>
            <CreationTitle
              label="Option title"
              value={draft.title}
              onChangeText={(title) => setDraft({ ...draft, title })}
              maxLength={120}
            />
            <Text style={styles.muted}>
              {draft.category} ·{" "}
              {Math.round(
                (Date.parse(draft.ends_at) - Date.parse(draft.starts_at)) /
                  60000,
              )}{" "}
              min
            </Text>
            <ActionRow
              label="Advanced details"
              icon={<Pencil size={17} color={colors.muted} />}
              trailing={<RowChevron color={colors.muted} />}
              onPress={() => setAdvancedVisible(true)}
            />
            <Action title="Add selected option" run={saveSelected} />
          </View>
        ) : null}
      </PlanningEditor>

      <PlanningEditor
        inline={inline}
        title="Advanced option details"
        visible={visible && advancedVisible}
        onClose={() => setAdvancedVisible(false)}
      >
        {draft ? (
          <>
            <Txt muted>
              Shared with{" "}
              {thread.audience === "private" ? "you only" : thread.audience}
              {thread.audience_id ? " group" : ""}; this audience cannot be
              changed here.
            </Txt>
            <Field
              label="Description (optional)"
              value={draft.description}
              onChangeText={(description) =>
                setDraft({ ...draft, description })
              }
              maxLength={2000}
              multiline
            />
            <View style={{ gap: 7 }}>
              <Text style={styles.muted}>Beacon category</Text>
              <Chips
                options={categories}
                value={draft.category}
                onChange={(category) => setDraft({ ...draft, category })}
              />
            </View>
            <DateField
              label="Option starts"
              value={draft.starts_at}
              onChange={(starts_at) => setDraft({ ...draft, starts_at })}
            />
            <DateField
              label="Option ends"
              value={draft.ends_at}
              onChange={(ends_at) => setDraft({ ...draft, ends_at })}
            />
            <Field
              label="Place name (optional)"
              value={draft.label}
              onChangeText={(label) => setDraft({ ...draft, label })}
              maxLength={160}
              placeholder="A public meeting spot or venue"
            />
            <Field
              label="Latitude (optional)"
              value={latitude}
              onChangeText={setLatitude}
              keyboardType="numbers-and-punctuation"
              placeholder="41.88"
            />
            <Field
              label="Longitude (optional)"
              value={longitude}
              onChangeText={setLongitude}
              keyboardType="numbers-and-punctuation"
              placeholder="-87.63"
            />
            <ActionRow
              label="Back to idea"
              icon={<ArrowLeft size={17} color={colors.muted} />}
              onPress={() => setAdvancedVisible(false)}
            />
          </>
        ) : (
          <Txt muted>Choose an activity idea before editing its details.</Txt>
        )}
      </PlanningEditor>
    </>
  );
}
