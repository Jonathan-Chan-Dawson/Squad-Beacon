import { decode, transferURL, type AdventureTransferV1 } from "./transfer";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Coffee,
  Dices,
  Flag,
  Leaf,
  Palette,
  Pencil,
  RotateCw,
  Swords,
  Zap,
} from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { Linking, Share, Text, View } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { ChatKeyboardFrame } from "@/src/features/messages/ChatKeyboard";
import {
  composerTiming,
  storeComposerSession,
} from "@/src/features/planning/composerSession";
import { Chip } from "@/src/shared/design-system";
import { useBeacon } from "@/src/shared/store";
import { Button, Field, Screen, useTheme } from "@/src/shared/ui";
import {
  setCreationDraftField,
  startCreationDraft,
} from "../socialPlanningSession";
import { QuestPreview } from "./QuestPreview";
import {
  activityFilters,
  matchingQuests,
  questBeaconFields,
  questPing,
  rollQuest,
  vibes,
  type ActivityFilter,
  type SideQuest,
  type Vibe,
} from "./quests";

const vibeIcons = {
  Random: Dices,
  Chill: Coffee,
  Competitive: Swords,
  Productive: BookOpen,
  Creative: Palette,
  Outdoors: Leaf,
};
const reveal = FadeIn.duration(240).reduceMotion(ReduceMotion.System);
const twists = [
  "Give the mission a ridiculous code name.",
  "Review the result in exactly six words.",
  "Invent a theme song.",
  "Narrate the finale like a sports commentator.",
];

export default function SpontaneityScreen() {
  const { userId, viewerEpoch, demo } = useBeacon();
  const { adventure } = useLocalSearchParams();
  const incoming = decode(adventure);
  const valid = incoming && incoming.kind !== "detour" ? incoming : null;
  return (
    <Machine
      key={JSON.stringify([userId, viewerEpoch, demo, valid])}
      viewer={userId}
      incoming={valid}
      invalid={adventure !== undefined && !valid}
    />
  );
}

function Machine({
  viewer,
  incoming,
  invalid,
}: {
  viewer: string | null;
  incoming: AdventureTransferV1 | null;
  invalid: boolean;
}) {
  const [initialQuest] = useState<SideQuest>(() =>
    incoming
      ? {
          id: "detour",
          title: incoming.title,
          description: incoming.description,
          minutes: incoming.minutes,
          category: incoming.category,
          activity: "Social",
          vibe: "Creative",
          icon: "🎲",
        }
      : rollQuest(matchingQuests("Random", "Any Activity"), [])!,
  );
  const [twist, setTwist] = useState("");
  const { semanticColors: colors, styles, tokens } = useTheme();
  const [vibe, setVibe] = useState<Vibe>("Random");
  const [filter, setFilter] = useState<ActivityFilter>("Any Activity");
  const [more, setMore] = useState(false);
  const [recent, setRecent] = useState<string[]>([initialQuest.id]);
  const [quest, setQuest] = useState<SideQuest>(initialQuest);
  const [title, setTitle] = useState(initialQuest.title);
  const [description, setDescription] = useState(initialQuest.description);
  const [editing, setEditing] = useState(false);
  const [confirmReroll, setConfirmReroll] = useState(false);
  const [error, setError] = useState("");
  const opening = useRef(false);
  useFocusEffect(
    useCallback(() => {
      opening.current = false;
    }, []),
  );

  const choices = matchingQuests(vibe, filter);
  const changed =
    quest && (title !== quest.title || description !== quest.description);
  const filteredOut = quest && (quest.id === "detour"
    ? vibe !== "Random" || filter !== "Any Activity"
    : !choices.includes(quest));
  const FilterToggle = more ? ChevronUp : ChevronDown;
  const wrap = {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: tokens.space.xs,
  } as const;
  const onlyCurrentMatch = choices.length === 1 && !filteredOut && !!quest;

  function roll() {
    const next = rollQuest(choices, recent);
    if (!next) return;
    setRecent([next.id, ...recent].slice(0, 5));
    setQuest(next);
    setTwist("");
    setTitle(next.title);
    setDescription(next.description);
    setEditing(false);
    setConfirmReroll(false);
    setError("");
  }

  const fullDescription = [description.trim(), twist]
    .filter(Boolean)
    .join("\n\n");
  const tooLong = fullDescription.length > 500;
  async function openDetour() {
    if (!quest || tooLong || !title.trim()) return;
    try {
      await Linking.openURL(
        transferURL({
          v: 1,
          kind: "detour",
          title: title.trim(),
          description: fullDescription,
          category: quest.category,
          minutes: quest.minutes,
        }),
      );
    } catch {
      setError("Detour could not open. Install it or share this idea instead.");
    }
  }
  function openEditor(kind: "beacon" | "ping") {
    if (!viewer || !quest || !title.trim() || tooLong || opening.current)
      return;
    opening.current = true;
    setError("");
    try {
      if (kind === "beacon") {
        const token = startCreationDraft(viewer);
        for (const [field, value] of Object.entries(
          questBeaconFields(quest, title, fullDescription),
        )) {
          setCreationDraftField(viewer, token, field, value);
        }
        router.push({
          pathname: "/create",
          params: { editor: "yes", planSession: token },
        });
      } else {
        const id = randomUUID();
        storeComposerSession(viewer, id, {
          ...(quest.id === "detour"
            ? { title: title.trim(), body: fullDescription, category: quest.category }
            : questPing(quest, title, fullDescription)),
          ...composerTiming(Date.now()),
          audience: "friends",
          audienceId: null,
          place: "",
          minutes: String(quest.minutes),
          options: [],
          touched: ["title", "body", "category"],
          publication: {},
        });
        router.push({
          pathname: "/planning/create",
          params: { kind: "ping", sessionId: id },
        });
      }
    } catch {
      opening.current = false;
      setError("Couldn’t open the editor. Try again.");
    }
  }

  return (
    <ChatKeyboardFrame compact>
      <Screen
        title="Spontaneity Machine"
        eyebrow=""
        compactHeader
        iconOnlyBack
        create={false}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 480,
            alignSelf: "center",
            gap: tokens.space.sm,
          }}
        >
          <View style={{ gap: tokens.space.xxs }}>
            <Text accessibilityRole="header" style={styles.title}>
              What’s the move?
            </Text>
            <Text style={styles.muted}>
              {quest?.id === "detour"
                ? `From Detour · Review before creating a ${incoming?.kind === "ping" ? "Ping" : "Beacon"}.`
                : "Find your next little adventure."}
            </Text>
          </View>
          {invalid && (
            <Text style={styles.error}>
              This Detour link is invalid. Showing a fresh idea.
            </Text>
          )}
          <View accessibilityLabel="Vibes" testID="quest-vibes" style={wrap}>
            {vibes.map((choice) => {
              const Icon = vibeIcons[choice];
              return (
                <Chip
                  key={choice}
                  label={choice === "Random" ? "Surprise me" : choice}
                  selected={choice === vibe}
                  icon={
                    <Icon
                      size={15}
                      color={
                        choice === vibe ? colors.accent : colors.textSecondary
                      }
                    />
                  }
                  onPress={() => {
                    setVibe(choice);
                    setConfirmReroll(false);
                  }}
                />
              );
            })}
          </View>
          <View style={{ alignSelf: "flex-start" }}>
            <Chip
              label={filter === "Any Activity" ? "More options" : filter}
              accessibilityLabel="More options"
              accessibilityState={{ expanded: more }}
              icon={<FilterToggle size={15} color={colors.textSecondary} />}
              onPress={() => setMore(!more)}
            />
          </View>
          {more && (
            <View
              accessibilityLabel="Activity filters"
              testID="quest-activity-filters"
              style={wrap}
            >
              {activityFilters.map((choice) => (
                <Chip
                  key={choice}
                  label={choice}
                  accessibilityLabel={`Activity filter: ${choice}`}
                  selected={filter === choice}
                  onPress={() => {
                    setFilter(choice);
                    setConfirmReroll(false);
                  }}
                />
              ))}
            </View>
          )}
          {quest && (
            <View
              testID="machine-quest"
              style={[
                styles.card,
                {
                  gap: tokens.space.sm,
                  borderColor: colors.border,
                  backgroundColor: tokens.categories[quest.category].tint,
                  padding: tokens.space.md,
                },
              ]}
            >
              <Animated.View key={quest.id} entering={reveal}>
                <QuestPreview
                  quest={quest}
                  title={title.trim() || quest.title}
                  description={description}
                />
              </Animated.View>
              {!!twist && <Text style={styles.body}>{twist}</Text>}
              {tooLong && (
                <Text style={styles.error}>
                  Shorten your idea or remove the twist to fit 500 characters.
                </Text>
              )}
              <View style={wrap}>
                <Button
                  compact
                  secondary
                  title={twist ? "New twist" : "Add a twist"}
                  icon={<Dices size={15} color={colors.accent} />}
                  onPress={() =>
                    setTwist(
                      twists[(twists.indexOf(twist) + 1) % twists.length],
                    )
                  }
                />
                {!!twist && (
                  <Button
                    compact
                    secondary
                    title="Remove twist"
                    onPress={() => setTwist("")}
                  />
                )}
                <Button
                  compact
                  secondary
                  title="Open in Detour"
                  disabled={!title.trim() || tooLong}
                  onPress={openDetour}
                />
                {!!error && (
                  <Button
                    compact
                    secondary
                    title="Share idea"
                    onPress={() => {
                      void Share.share({
                        message: title + "\n" + fullDescription,
                      }).catch(() => setError("Sharing unavailable."));
                    }}
                  />
                )}
              </View>
              {editing && (
                <View style={{ gap: tokens.space.sm }}>
                  <Field
                    label="Quest title"
                    value={title}
                    maxLength={120}
                    onChangeText={setTitle}
                  />
                  <Field
                    label="Quest description"
                    value={description}
                    maxLength={500}
                    onChangeText={setDescription}
                    multiline
                  />
                </View>
              )}
            </View>
          )}
          {!choices.length ? (
            <View style={{ gap: tokens.space.xs, alignItems: "flex-start" }}>
              <Text accessibilityLiveRegion="polite" style={styles.body}>
                No ideas match these filters.
              </Text>
              <Button
                compact
                secondary
                title="Clear activity filter"
                onPress={() => setFilter("Any Activity")}
              />
            </View>
          ) : onlyCurrentMatch ? (
            <Text accessibilityLiveRegion="polite" style={styles.muted}>
              This is the only idea that matches. Change the filters for more.
            </Text>
          ) : confirmReroll ? (
            <View style={{ gap: tokens.space.xs }}>
              <Text style={styles.body}>Replace this idea and its edits?</Text>
              <View style={wrap}>
                <Button compact title="Replace and roll" onPress={roll} />
                <Button
                  compact
                  secondary
                  title="Keep idea"
                  onPress={() => setConfirmReroll(false)}
                />
              </View>
            </View>
          ) : (
            <View style={{ alignItems: "flex-start", gap: tokens.space.xs }}>
              {filteredOut && (
                <Text style={styles.label}>
                  Your next roll will use the new filters.
                </Text>
              )}
              <Button
                compact
                secondary
                title={quest ? "Try another" : "Generate idea"}
                onPress={() => (changed ? setConfirmReroll(true) : roll())}
                icon={<RotateCw size={16} color={colors.accent} />}
              />
            </View>
          )}
          {quest && (
            <>
              {!editing && (
                <Button
                  title="Create Beacon"
                  disabled={!viewer || !title.trim() || tooLong}
                  icon={<Flag size={17} color={colors.onAccent} />}
                  onPress={() => openEditor("beacon")}
                />
              )}
              <View style={wrap}>
                {!editing && (
                  <Button
                    title="Ask friends (Ping)"
                    compact
                    secondary
                    disabled={!viewer || !title.trim() || tooLong}
                    icon={<Zap size={15} color={colors.accent} />}
                    onPress={() => openEditor("ping")}
                  />
                )}
                <Button
                  title={editing ? "Done editing" : "Edit idea"}
                  compact
                  secondary
                  icon={<Pencil size={14} color={colors.textSecondary} />}
                  onPress={() => setEditing(!editing)}
                />
              </View>
            </>
          )}
          {!!error && (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          )}
        </View>
      </Screen>
    </ChatKeyboardFrame>
  );
}
