import { SectionHint } from "../onboarding/SectionTutorial";
import { Postcard } from "@/src/shared/Postcard";
import { RowChevron } from "@/src/shared/RowChevron";
import { PremiumPreview } from "@/src/features/profile/settings/PremiumUI";
import { SemanticEmpty } from "@/src/features/onboarding/OnboardingUI";
import { randomUUID } from "expo-crypto";
import { useNow } from "@/src/shared/useNow";
import { CreationSavedDrafts } from "./components/CreationSavedDrafts";
import { LoginToUse } from "@/src/features/auth/LoginToUse";
import React, { useCallback, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams, type Href } from "expo-router";
import {
  ArrowRight, ChevronDown, ChevronUp, Plus, Search, X, Route, NotebookPen, Shuffle, Pencil, Sparkles, Bookmark, LayoutGrid,
  CupSoda, Footprints, BookOpenText, ShoppingCart, MessagesSquare, Utensils, Bike, GraduationCap, ShoppingBag, MapPinned, Mountain, Joystick,
  Paintbrush, Laptop, HeartPulse, Luggage, Handshake, Cake, Headphones, Aperture, Bus, House,
} from "lucide-react-native";
import { useDesignTheme } from "@/src/shared/design-system";
import { ActivityBadge } from "./ActivityBadge";
import { matchesSearch } from "@/src/shared/search";
import {
  mainTemplateFamilies,
  moreTemplateFamilies,
  familyTemplates,
  type TemplateFamily,
} from "./templateBrowser";
import { useSpontaneityEntry } from "./spontaneity/SpontaneityEntry";
import { connectedPlanningEnabled } from "../planning/connected";
import { planningCreationModes, PlanningTypeIcon } from "@/src/features/planning/PlanningKindSelector";
import { useBeacon } from "@/src/shared/store";
import { creationHandoffParams } from "./createHandoff";
import {
  publicRecipes as catalog,
  templateMatchesSearch,
  type BeaconTemplate,
} from "@/src/shared/templates";
import {
  Button,
  Empty,
  IconButton,
  Screen,
  Txt,
  useTheme,
} from "@/src/shared/ui";

function TemplateChoice({
  item,
  icon,
  expanded,
  onPreview,
  onApply,
  title,
}: {
  item: BeaconTemplate;
  icon: React.ReactNode;
  expanded: boolean;
  onPreview: () => void;
  onApply: () => void;
  title?: string;
}) {
  const { colors, tokens } = useDesignTheme();
  const tools = (item.suggestedTools ?? []).map(
    (tool) =>
      ({
        chat: "Chat",
        checklist: "Checklist",
        notes: "Sketchboard",
        focus: "Timer",
        memories: "Memories",
        music: "Music",
        scoreboard: "Teams",
      })[tool],
  );
  return (
    <View style={{ borderBottomWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={title ?? item.title}
          onPress={onApply} style={({ pressed }) => ({
            flex: 1, minHeight: 60, paddingVertical: 8, flexDirection: "row",
            gap: 12, alignItems: "center", opacity: pressed ? 0.6 : 1,
          })}>
          {icon}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ ...tokens.type.secondary, fontWeight: "600", color: colors.textPrimary }}>{title ?? item.title}</Text>
            <Text numberOfLines={1} style={{ ...tokens.type.caption, color: colors.textSecondary }}>
              {item.minutes} min{tools.length ? " · " + tools.join(" · ") : ""}
            </Text>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={"Preview " + (title ?? item.title)}
          accessibilityState={{ expanded }} aria-expanded={expanded} onPress={onPreview}
          style={{ width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          {expanded ? <ChevronUp size={19} color={colors.accent} /> : <ChevronDown size={19} color={colors.textSecondary} />}
        </Pressable>
      </View>
      {expanded && (
        <View
          style={{
            gap: 6,
            paddingTop: 8,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          {!!item.description && (
            <Text
              style={{ color: colors.textSecondary, ...tokens.type.caption }}
            >
              {item.description}
            </Text>
          )}
          {(item.prepPrompts ?? []).map((prompt, index) => (
            <Text
              key={index}
              style={{ color: colors.textSecondary, ...tokens.type.caption }}
            >
              • {prompt}
            </Text>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Use template " + (title ?? item.title)}
            onPress={onApply}
            style={({ pressed }) => ({
              minHeight: 44, alignItems: "center", flexDirection: "row", gap: 6, opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text style={{ ...tokens.type.secondary, fontWeight: "600", color: colors.accent }}>Use this template</Text>
            <ArrowRight size={16} color={colors.accent} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

function recommendationFamily(item: BeaconTemplate) {
  const quickFamilies: Record<string, string> = {
    "quick-coffee": "food-dining",
    "quick-study": "study-learning",
    "quick-walk": "nature-outdoors",
  };
  return item.groupId ?? quickFamilies[item.id ?? ""] ?? item.category;
}

export function CreateHome({
  browserScreen = false,
  onBlank,
  onReuse,
  onTemplate,
  context: handoffContext,
  selectedFriends = [],
  contextError = "",
  onClearInvitees,
  onClearStatusSource,
}: {
  browserScreen?: boolean;
  onBlank: () => void;
  onReuse: (id: string) => void;
  onTemplate: (template: BeaconTemplate) => void;
  context?: Record<string, string>;
  selectedFriends?: { id: string; name: string }[];
  contextError?: string;
  onRemoveInvitee?: (id: string) => void;
  onClearInvitees?: () => void;
  onClearStatusSource?: () => void;
  inviteeControl?: React.ReactNode;
}) {
  const { data, userId } = useBeacon();
  const routeContext = useLocalSearchParams<{
    threadId?: string;
    planId?: string;
    latitude?: string;
    longitude?: string;
    placeLabel?: string;
    inviteeIds?: string;
    statusSourceId?: string;
    activityNoteId?: string;
    featureAfter?: string;
    startsAt?: string;
    fromMap?: string;
    timezone?: string;
    savedDraft?: string;
    templates?: string;
  }>();
  const context = handoffContext ?? creationHandoffParams(routeContext);
  const { styles, colors } = useTheme();
  const design = useDesignTheme();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const togglePreview = (id: string) =>
    setPreviewId((current) => (current === id ? null : id));
  const browser =
    browserScreen ||
    routeContext.templates === "mine" ||
    routeContext.templates === "all";
  const [source, setSource] = useState(
    routeContext.templates === "mine" ? "My Templates" : "Browse",
  );
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<TemplateFamily | null>(null);
  const surprise = useSpontaneityEntry();
  const clockNow = useNow();
  const [focusedAt, setFocusedAt] = useState(() => Date.now());
  const now = Math.max(clockNow, focusedAt);
  const own =
    data.viewer_id === userId
      ? data.templates.filter((item) => item.owner_id === userId)
      : [];
  const history = data.activities
    .filter((item) => item.owner_id === userId)
    .slice()
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const recent = history
    .filter((item) => item.mode !== "solo" && Date.parse(item.starts_at) < now)
    .slice(0, 3);
  useFocusEffect(
    useCallback(() => {
      setFocusedAt(Date.now());
    }, []),
  );
  const interests =
    data.profiles.find((item) => item.id === userId)?.interests ?? [];
  const recommended = [
    "study-learning",
    "sports-fitness",
    "hangout-social",
    "nature-outdoors",
    "productivity-errands",
    "gaming",
  ]
    .map(
      (groupId) =>
        catalog
          .filter((item) => recommendationFamily(item) === groupId)
          .sort((a, b) => {
            const score = (item: BeaconTemplate) =>
              history
                .slice(0, 10)
                .filter((row) => row.category === item.category).length +
              interests.filter((interest) =>
                `${item.title} ${item.groupLabel ?? ""}`
                  .toLowerCase()
                  .includes(interest.toLowerCase()),
              ).length *
                3;
            const preferred = new Set([
              "Basketball",
              "General Hangout",
              "Hiking",
              "Grocery Run",
            ]);
            return (
              score(b) - score(a) ||
              Number(preferred.has(b.title)) - Number(preferred.has(a.title))
            );
          })[0],
    )
    .filter((item): item is BeaconTemplate => !!item);
  for (const item of catalog)
    if (
      recommended.length < 6 &&
      !recommended.some(
        (row) => recommendationFamily(row) === recommendationFamily(item),
      )
    )
      recommended.push(item);
  const card = (
    key: string,
    title: string,
    detail: string,
    onPress: () => void,
    icon: React.ReactNode = <Sparkles size={20} color={colors.green} />,
  ) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 9,
          minHeight: 62,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <View style={{ width: 38, alignItems: "center" }}>{icon}</View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text numberOfLines={2} style={[styles.h2, { fontSize: 15 }]}>
          {title}
        </Text>
        <Text numberOfLines={2} style={[styles.muted, { fontSize: 13, lineHeight: 17 }]}>
          {detail}
        </Text>
      </View>
      <RowChevron color={colors.muted} />
    </Pressable>
  );
  const recipeCard = (item: BeaconTemplate) => (
    <TemplateChoice
      key={item.id ?? item.title}
      item={item}
      icon={recipeIcon(item)}
      expanded={previewId === (item.id ?? item.title)}
      onPreview={() => togglePreview(item.id ?? item.title)}
      onApply={() => onTemplate(item)}
    />
  );
  const savedRoute = (id: string, edit = false) => {
    router.push({
      pathname: "/create",
      params: {
        template: id,
        ...context,
        planSession: undefined,
        ...(edit ? { editTemplate: "yes" } : {}),
      },
    });
  };
  const savedCard = (item: (typeof own)[number]) => (
    <TemplateChoice
      key={item.id}
      item={{
        ...item,
        suggestedTools: (
          [
            ["chat", "enable_chat"],
            ["checklist", "enable_checklist"],
            ["notes", "enable_journal"],
            ["focus", "enable_focus"],
            ["memories", "enable_experiences"],
            ["music", "enable_music"],
            ["scoreboard", "enable_scoreboard"],
          ] as const
        )
          .filter(([, key]) => item.module_defaults?.[key])
          .map(([tool]) => tool),
      }}
      title={item.name}
      icon={<ActivityBadge category={item.category} size={34} />}
      expanded={previewId === "saved:" + item.id}
      onPreview={() => togglePreview("saved:" + item.id)}
      onApply={() => savedRoute(item.id)}
    />
  );
  const icons = {
    hangout: MessagesSquare, food: Utensils, sports: Bike, study: GraduationCap,
    errands: ShoppingBag, outing: MapPinned, outdoors: Mountain, gaming: Joystick,
    creative: Paintbrush, work: Laptop, wellness: HeartPulse, travel: Luggage,
    community: Handshake, celebrations: Cake, music: Headphones,
    photography: Aperture, transport: Bus, home: House,
  };
  function familyIcon(group?: TemplateFamily) {
    const Icon = icons[group?.icon as keyof typeof icons] ?? Sparkles;
    const tone = group && ["food", "errands", "celebrations"].includes(group.icon) ? design.colors.warning
      : group && ["outdoors", "wellness", "sports", "hangout"].includes(group.icon) ? design.colors.success
        : design.colors.accent;
    return (
      <View style={{
        width: 38, height: 38, alignItems: "center", justifyContent: "center",
        backgroundColor: tone + "20", borderRadius: 13,
      }}>
        <Icon size={20} strokeWidth={1.8} color={tone} />
      </View>
    );
  }
  function recipeIcon(item: BeaconTemplate) {
    const recipeIcons = { Coffee: CupSoda, Running: Footprints, Reading: BookOpenText, "Grocery Run": ShoppingCart };
    const Icon = recipeIcons[item.title as keyof typeof recipeIcons];
    const group = [...mainTemplateFamilies, ...moreTemplateFamilies].find(
      (row) => row.groupId === recommendationFamily(item),
    );
    return Icon ? (
      <View style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSelected, borderRadius: 13 }}>
        <Icon size={20} strokeWidth={1.8} color={design.colors.accent} />
      </View>
    ) : familyIcon(group);
  }
  const familyCard = (item: TemplateFamily) =>
    card(item.id, item.title, item.description, () => setFamily(item), familyIcon(item));
  const search = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9, paddingLeft: 14,
      borderRadius: 15, backgroundColor: design.colors.surface }}>
      <Search size={17} color={colors.muted} />
      <TextInput accessibilityLabel={browser ? "Search" : "Search activities or templates"}
        placeholder="Search templates" placeholderTextColor={colors.muted}
        value={query} onChangeText={setQuery} returnKeyType="search"
        style={{ flex: 1, minHeight: 44, fontSize: 14, color: design.colors.textPrimary }} />
      {!!query && <IconButton label="Clear search" onPress={() => setQuery("")}><X size={18} color={colors.muted} /></IconButton>}
    </View>
  );
  const openBrowser = (nextSource = "Browse") => {
    router.push({
      pathname: "/beacon-templates",
      params: {
        ...context,
        templates: nextSource === "My Templates" ? "mine" : "all",
      },
    });
  };
  const appResults = (family ? familyTemplates(family) : catalog).filter(
    (item) => templateMatchesSearch(item, query),
  );
  const savedResults = own.filter((item) =>
    matchesSearch(query, item.name, item.title, item.category),
  );
  const section = (title: string, children: React.ReactNode) => (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={[styles.h2, { fontSize: 16, letterSpacing: -0.35 }]}>{title}</Text>
      {children}
    </View>
  );
  if (browser)
    return (
      <Screen
        title={
          source === "My Templates"
            ? "My Templates"
            : (family?.title ?? "Beacon Templates")
        }
        eyebrow=""
        compactHeader
        create={false}
        scrollStateKey={source + (family?.id ?? "")}
      >
        <View style={{ flexDirection: "row", gap: 6 }}>
          {["Browse", "My Templates"].map((tab) => (
            <Pressable key={tab} accessibilityRole="button" accessibilityState={{ selected: source === tab }}
              onPress={() => { setSource(tab); setFamily(null); }}
              style={({ pressed }) => ({
                flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", minHeight: 44,
                borderRadius: 13, backgroundColor: source === tab ? colors.surfaceSelected : pressed ? colors.surface : "transparent",
              })}>
              {tab === "Browse" ? <LayoutGrid size={16} color={source === tab ? colors.accent : colors.muted} />
                : <Bookmark size={16} color={source === tab ? colors.accent : colors.muted} />}
              <Text style={{ flexShrink: 1, fontWeight: "600", color: source === tab ? colors.green : colors.muted }}>{tab}</Text>
            </Pressable>
          ))}
        </View>
        {search}
        {!userId && !family && source === "Browse" && <SectionHint templates />}
        {source === "My Templates" && !!userId && <PremiumPreview kind="Beacon" />}
        {source === "My Templates" ? (
          <>
            {savedResults.map((item) => (
              <View
                key={item.id}
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <View style={{ flex: 1 }}>{savedCard(item)}</View>
                <IconButton
                  label={`Edit template ${item.name}`}
                  onPress={() => savedRoute(item.id, true)}
                >
                  <Pencil size={18} color={colors.muted} />
                </IconButton>
              </View>
            ))}
            {!userId ? (
              <LoginToUse destination="/beacon-templates" params={{ ...context, templates: "mine" }} detail="Log in to see your saved templates." />
            ) : !savedResults.length && (
              <SemanticEmpty
                name={query.trim() ? "empty.search" : "empty.templates"}
                illustration="templates"
                density="section"
                action={{
                  label: query.trim() ? "Clear search" : "Browse templates",
                  onPress: () => {
                    setQuery("");
                    setSource("Browse");
                    setFamily(null);
                  },
                }}
              />
            )}
            {userId && <Button
              secondary
              title="Create Blank Template"
              onPress={() => {
                router.push({
                  pathname: "/create",
                  params: {
                    ...context,
                    saveTemplate: "yes",
                    editor: "yes",
                    planSession: undefined,
                  },
                });
              }}
            />}
          </>
        ) : family ? (
          <>
            <Button
              compact
              secondary
              title="Back to categories"
              onPress={() => setFamily(null)}
            />
            <Txt muted>{family.description}</Txt>
            {appResults.map(recipeCard)}
            {!appResults.length && (
              <Empty
                title="No matching templates"
                body="Try another activity or go back to categories."
              />
            )}
          </>
        ) : query.trim() ? (
          <>
            {appResults.map(recipeCard)}
            {!appResults.length && (
              <Empty
                title="No matching templates"
                body="Try another activity or category."
              />
            )}
          </>
        ) : (
          <>
            {section(
              "Quick start",
              <View>
                {mainTemplateFamilies.map(familyCard)}
              </View>,
            )}
            {section(
              "More activities",
              <View>
                {moreTemplateFamilies.map(familyCard)}
              </View>,
            )}
          </>
        )}
      </Screen>
    );
  return (
    <Screen
      title="Create"
      compactHeader
      eyebrow=""
      create={false}
    >
      <Text accessibilityRole="header" style={{ color: colors.ink, fontWeight: "700", fontSize: 26, letterSpacing: -0.9 }}>
        What’s the plan?
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New Beacon"
        accessibilityHint="Pick a time and invite friends"
        onPress={onBlank}
        style={({ pressed }) => ({
          minHeight: 160, justifyContent: "flex-end", padding: 16,
          overflow: "hidden", borderRadius: 22, backgroundColor: "#24204B",
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Postcard scene="sunset" />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: "#FFFFFF", fontSize: 21, fontWeight: "700", letterSpacing: -0.5 }}>New Beacon</Text>
            <Text style={{ color: "#F6F6FF", fontSize: 13 }}>Pick a time and invite friends.</Text>
          </View>
          <View style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 21, backgroundColor: "#FFFFFF" }}>
            <Plus color="#24204B" size={23} />
          </View>
        </View>
      </Pressable>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {planningCreationModes.filter(({ kind }) => kind !== "time" || connectedPlanningEnabled(data)).map(({ kind, label, tab, description }) => (
            <Pressable key={kind} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={description}
              onPress={() => router.push({ pathname: "/planning/create", params: { ...context, kind, sessionId: randomUUID() } })}
              style={({ pressed }) => ({
                flexBasis: "45%", flexGrow: 1, padding: 13, gap: 4,
                backgroundColor: pressed ? design.colors.surfaceSelected : design.colors.surface,
                borderRadius: 18, boxShadow: "0 3px 12px rgba(10,16,40,0.05)",
              })}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                <PlanningTypeIcon kind={kind} size={32} />
                <RowChevron compact color={colors.muted} />
              </View>
              <Text style={[styles.h2, { fontSize: 15 }]}>{kind === "time" ? "Find time" : tab}</Text>
              <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 17 }}>
                {{ ping: "See who’s in", time: "Compare times", vote: "Let friends pick", draw: "Pick at random" }[kind]}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line }}>
          {[
            { label: "Create Plan", text: "Plan", Icon: Route, open: () =>
              router.push({ pathname: data.is_demo || data.capabilities?.plan_editor ? "/plan-editor" : "/plans", params: data.is_demo || data.capabilities?.plan_editor ? {} : { create: "yes" } } as Href) },
            { label: "Activity Note", text: "Note", Icon: NotebookPen, open: () => router.push("/activity-note") },
            { label: "Surprise me", text: "Surprise me", Icon: Shuffle, open: surprise },
          ].map(({ label, text, Icon, open }) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={open}
              style={({ pressed }) => ({ minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, flexGrow: 1, opacity: pressed ? 0.6 : 1 })}>
              <Icon size={17} color={colors.green} />
              <Text style={[styles.h2, { fontSize: 13 }]}>{text}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {(selectedFriends.length > 0 || context.statusSourceId || context.planId || context.threadId || context.placeLabel) && (
        <Txt muted>{[
          selectedFriends.length ? `${selectedFriends.length} ${selectedFriends.length === 1 ? "friend" : "friends"} selected` : "",
          context.placeLabel,
          context.planId ? "Adding to a Plan" : context.threadId ? "Council proposal" : context.statusSourceId ? "From your activity note" : "",
        ].filter(Boolean).join(" · ")}</Txt>
      )}
      {!!contextError && (
        <Text accessibilityRole="alert" style={styles.error}>
          {contextError}
        </Text>
      )}
      {selectedFriends.length || contextError ? (
        <Button
          compact
          secondary
          title="Clear selected people"
          onPress={() => onClearInvitees?.()}
        />
      ) : null}
      {context.statusSourceId ? (
        <Button
          compact
          secondary
          title="Clear activity source"
          onPress={() => onClearStatusSource?.()}
        />
      ) : null}
      {userId && <CreationSavedDrafts key={userId} savedToken={routeContext.savedDraft} />}
      {search}
      {query.trim() ? (
        <>
          {!!appResults.length && section("SEARCH RESULTS", appResults.map(recipeCard))}
          {!!savedResults.length &&
            section("MY TEMPLATES", savedResults.map(savedCard))}
          {!appResults.length && !savedResults.length ? (
            <Empty
              title="No matching templates"
              body="Try another search or create a blank Beacon."
            />
          ) : null}
        </>
      ) : (
        <>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              columnGap: 8,
            }}
          >
            <Text style={styles.h2}>Quick starts</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See All Templates"
              onPress={() => openBrowser()}
              style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 3 }}
            >
              <Text
                style={{ color: colors.green, fontSize: 13, fontWeight: "600" }}
              >
                See all templates
              </Text>
              <RowChevron color={colors.green} />
            </Pressable>
          </View>
          <View testID="creation-starters">
            {recommended.map(recipeCard)}
          </View>
          {!!recent.length &&
            section(
              "RECENT BEACONS",
              recent.map((item) =>
                card(
                  item.id,
                  item.title,
                  `${new Date(item.starts_at).toLocaleDateString()} · Reuse`,
                  () => onReuse(item.id),
                  <ActivityBadge category={item.category} size={34} />,
                ),
              ),
            )}
        </>
      )}
      {userId && <Button compact secondary title="My Templates" onPress={() => openBrowser("My Templates")} />}
    </Screen>
  );
}
