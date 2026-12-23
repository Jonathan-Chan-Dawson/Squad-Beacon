import { decode, transferURL, type AdventureTransferV1 } from "./transfer";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import {
  BookOpen,
  SlidersHorizontal,
  ExternalLink,
  Share2,
  Ellipsis,
  Undo2,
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
import { ActionRow } from "@/src/shared/ContextMenu";
import { HomeAction } from "../components/HomeAction";
import { BeaconCardArtwork } from "../components/BeaconCardArtwork";
import { Button, Field, Screen, Sheet, useTheme } from "@/src/shared/ui";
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
  const [options, setOptions] = useState(false);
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
  const filteredOut =
    quest &&
    (quest.id === "detour"
      ? vibe !== "Random" || filter !== "Any Activity"
      : !choices.includes(quest));
  const [draftVibe, setDraftVibe] = useState<Vibe>(vibe);
  const [draftFilter, setDraftFilter] = useState<ActivityFilter>(filter);
  const [previous, setPrevious] = useState<{
    quest: SideQuest;
    title: string;
    description: string;
    twist: string;
    recent: string[];
    editing: boolean;
  }>();
  const activeFilters = [
    vibe === "Random" ? "" : vibe,
    filter === "Any Activity" ? "" : filter,
  ].filter(Boolean);
  const wrap = {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: tokens.space.sm,
  } as const;
  const onlyCurrentMatch = choices.length === 1 && !filteredOut && !!quest;

  function roll() {
    const next = rollQuest(choices, recent);
    if (!next) return;
    setPrevious({ quest, title, description, twist, recent, editing });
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
  function restoreIdea() {
    if (!previous) return;
    setQuest(previous.quest);
    setTitle(previous.title);
    setDescription(previous.description);
    setTwist(previous.twist);
    setRecent(previous.recent);
    setEditing(previous.editing);
    setPrevious(undefined);
    setConfirmReroll(false);
    setError("");
  }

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
      setError(
        "Detour could not open. Choose Share idea in Idea options instead.",
      );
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
            ? {
                title: title.trim(),
                body: fullDescription,
                category: quest.category,
              }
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
            gap: tokens.space.row,
          }}
        >
          <View style={{ gap: tokens.space.xxs }}>
            <Text accessibilityRole="header" style={styles.title}>
              What’s the move?
            </Text>
            <Text style={styles.muted}>
              {quest?.id === "detour"
                ? `From Detour · Review before creating a ${incoming?.kind === "ping" ? "Ping" : "Beacon"}.`
                : "Pick an idea, then invite your people."}
            </Text>
          </View>
          {invalid && (
            <Text style={styles.error}>
              This Detour link is invalid. Showing a fresh idea.
            </Text>
          )}
          <View
            style={[
              wrap,
              { alignItems: "center", justifyContent: "space-between" },
            ]}
          >
            <Chip
              label={
                activeFilters.length
                  ? activeFilters.join(" · ")
                  : "Mood & activity"
              }
              icon={<SlidersHorizontal size={16} color={colors.accent} />}
              selected={!!activeFilters.length}
              accessibilityLabel="Mood and activity filters"
              accessibilityState={{ expanded: more }}
              onPress={() => {
                setDraftVibe(vibe);
                setDraftFilter(filter);
                setMore(true);
              }}
            />
            <HomeAction
              plain
              label="Idea options"
              icon={<Ellipsis size={20} color={colors.textPrimary} />}
              onPress={() => setOptions(true)}
            />
          </View>
          <Sheet
            title="Idea options"
            visible={options}
            onClose={() => setOptions(false)}
          >
            <ActionRow
              label="Open in Detour"
              detail="Continue in the Detour app"
              icon={<ExternalLink size={20} color={colors.accent} />}
              disabled={!title.trim() || tooLong}
              onPress={() => {
                setOptions(false);
                void openDetour();
              }}
            />
            <ActionRow
              label="Share idea"
              icon={<Share2 size={20} color={colors.accent} />}
              disabled={!title.trim() || tooLong}
              onPress={() => {
                setOptions(false);
                void Share.share({
                  message: title.trim() + "\n" + fullDescription,
                }).catch(() => setError("Sharing unavailable."));
              }}
            />
          </Sheet>
          <Sheet
            visible={more}
            title="Mood & activity"
            onClose={() => setMore(false)}
          >
            <View style={{ gap: tokens.space.md }}>
              <Text style={styles.h2}>What’s the mood?</Text>
              <View
                accessibilityLabel="Vibes"
                testID="quest-vibes"
                style={wrap}
              >
                {vibes.map((choice) => {
                  const Icon = vibeIcons[choice];
                  return (
                    <Chip
                      key={choice}
                      label={choice === "Random" ? "Surprise me" : choice}
                      selected={choice === draftVibe}
                      icon={
                        <Icon
                          size={15}
                          color={
                            choice === draftVibe
                              ? colors.accent
                              : colors.textSecondary
                          }
                        />
                      }
                      onPress={() => {
                        setDraftVibe(choice);
                      }}
                    />
                  );
                })}
              </View>
              <Text style={styles.h2}>Activity</Text>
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
                    selected={draftFilter === choice}
                    onPress={() => {
                      setDraftFilter(choice);
                    }}
                  />
                ))}
              </View>
              <Button
                title="Apply filters"
                onPress={() => {
                  setVibe(draftVibe);
                  setFilter(draftFilter);
                  setMore(false);
                  setConfirmReroll(false);
                }}
              />
              <Button
                title="Reset filters"
                secondary
                compact
                onPress={() => {
                  setDraftVibe("Random");
                  setDraftFilter("Any Activity");
                }}
              />
            </View>
          </Sheet>
          {quest && (
            <View
              testID="machine-quest"
              style={[
                styles.card,
                {
                  gap: tokens.space.md,
                  borderColor: editing ? colors.accent : colors.border,
                  backgroundColor: colors.surface,
                  overflow: "hidden",
                  padding: tokens.space.md,
                },
              ]}
            >
              <BeaconCardArtwork
                category={quest.category}
                variant={editing ? "Orbit" : "Constellation"}
                integrated
                quiet
              />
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
                <HomeAction
                  plain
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
              </View>
              {editing && (
                <View style={{ gap: tokens.space.sm }}>
                  <View style={{flexDirection:"row",gap:8,alignItems:"center",borderTopWidth:1,borderColor:colors.border,paddingTop:12}}>
                    <Dices size={18} color={colors.accent} />
                    <Text style={styles.h2}>Make it yours</Text>
                  </View>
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
            filteredOut && (
              <Text style={styles.muted}>
                Your next idea will use the new filters.
              </Text>
            )
          )}
          <View
            style={[
              wrap,
              { alignItems: "center", justifyContent: "space-between" },
            ]}
          >
            {!!choices.length && !onlyCurrentMatch && !confirmReroll && (
              <HomeAction
                plain
                title="Try another"
                onPress={() =>
                  changed || twist ? setConfirmReroll(true) : roll()
                }
                icon={<RotateCw size={16} color={colors.accent} />}
              />
            )}
            {previous && !changed && !twist && !editing && (
              <HomeAction
                plain
                title="Undo"
                icon={<Undo2 size={16} color={colors.accent} />}
                onPress={restoreIdea}
              />
            )}
          </View>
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
                    title="Ask friends"
                    accessibilityLabel="Ask friends (Ping)"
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
