import { Postcard } from "@/src/shared/Postcard";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  Check,
  Search,
  X,
  Trash2,
  UserRound,
  Heart,
  Target,
  Trophy,
  Dumbbell,
  Trees,
  Gamepad2,
  Music,
  Palette,
  Monitor,
  BookOpen,
  Utensils,
  MessageCircleMore,
  Plane,
  Briefcase,
  Car,
  Shirt,
  PawPrint,
  Languages,
  Users,
  Sparkles,
} from "lucide-react-native";
import { Action, Button, Field, Screen, Txt, useTheme } from "@/src/shared/ui";
import { useBeacon } from "@/src/shared/store";
import type { Activity, AspirationGoal, Profile } from "@/src/shared/types";
import {
  copyAspirationGoalsForSurvey,
  getAspirationProgress,
} from "@/src/features/profile/aspirations";
import {
  IDENTITY_CATALOG,
  INTEREST_CATALOG,
} from "@/src/shared/interestCatalog";
import { ProfileAvatar } from "./ProfileAvatar";
import {
  profileEditorDraft,
  profileEditorPayload,
  requireProfileOwner,
  surveyIdentityTags,
  validateProfileEditor,
} from "./profileEditorDraft";

export type { AspirationGoal } from "@/src/shared/types";
export { getAspirationProgress } from "@/src/features/profile/aspirations";

type SurveyProfile = Profile & {
  identity_tags?: string[];
  aspiration_goals?: AspirationGoal[];
  onboarding_survey_status?: "pending" | "skipped" | "completed";
};

type SurveyProps = {
  profile: SurveyProfile;
  activities?: Activity[];
  mode?: "onboarding" | "retake";
  onComplete?: () => void;
  onSkip?: () => void;
  onSavingChange?: (saving: boolean) => void;
  onProfileSaved?: (profile: Profile) => void;
  onStepChange?: (step: number) => void;
};

function tagKey(group: string, tag: string) {
  return `${group}: ${tag}`;
}

const categoryArt: Record<string, typeof Trophy> = {
  Sports: Trophy,
  Fitness: Dumbbell,
  Outdoors: Trees,
  Gaming: Gamepad2,
  Music,
  Arts: Palette,
  Technology: Monitor,
  Education: BookOpen,
  Food: Utensils,
  Social: MessageCircleMore,
  Travel: Plane,
  Business: Briefcase,
  "Cars / Motorsports": Car,
  Fashion: Shirt,
  Animals: PawPrint,
  "Culture / Languages": Languages,
  Community: Users,
  Other: Sparkles,
};

const catalog = INTEREST_CATALOG.flatMap(category =>
  category.subcategories.flatMap(subcategory =>
    subcategory.interests.map(interest => ({
      interest,
      category: category.name,
      subcategory: subcategory.name,
      search: `${interest} ${category.name} ${subcategory.name}`.toLocaleLowerCase(),
    })),
  ),
);

function SurveyChip({
  label,
  selected,
  onPress,
  remove = false,
  disabled = false,
  single = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  remove?: boolean;
  disabled?: boolean;
  single?: boolean;
}) {
  const { styles, colors, semanticColors } = useTheme();
  const Art =
    single && Object.hasOwn(categoryArt, label)
      ? categoryArt[label]
      : undefined;
  return (
    <Pressable
      accessibilityRole={single ? "radio" : "button"}
      accessibilityLabel={
        single ? label : `${selected ? "Remove" : "Choose"} ${label}`
      }
      accessibilityState={
        single ? { checked: selected, disabled } : { selected, disabled }
      }
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 44,
        minWidth: 44,
        maxWidth: "100%",
        justifyContent: "center",
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <View
        style={[
          styles.chip,
          {
            minHeight: 34,
            borderWidth: 0,
            borderRadius: 10,
            maxWidth: "100%",
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            backgroundColor: selected
              ? semanticColors.surfaceSelected
              : colors.white,
            borderColor: selected ? semanticColors.accent : colors.line,
            paddingVertical: 4,
          },
        ]}
      >
        {Art ? (
          <Art size={16} color={semanticColors.accent} />
        ) : remove ? (
          <X size={14} color={semanticColors.accent} />
        ) : selected ? (
          <Check size={14} color={semanticColors.accent} />
        ) : null}
        <Text
          style={[
            styles.chipText,
            {
              color: selected ? semanticColors.textPrimary : colors.ink,
              flexShrink: 1,
            },
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function SurveyOptions<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
    >
      {options.map((option) => (
        <SurveyChip
          key={option}
          single
          label={option}
          selected={option === value}
          onPress={() => onChange(option)}
        />
      ))}
    </View>
  );
}

function ProfileSurveyBody({
  profile,
  activities = [],
  onComplete,
  onSkip,
  onSavingChange,
  onProfileSaved,
  onStepChange,
}: SurveyProps) {
  const { styles, colors, semanticColors } = useTheme();
  const { act, userId, getCurrentProfile, getViewerEpoch } = useBeacon();
  const [epoch] = useState(getViewerEpoch);
  const [baseline] = useState(() => ({
    ...profileEditorDraft(profile),
    identity_tags: surveyIdentityTags(profile),
  }));
  const savingLock = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const [step, setStep] = useState(0);
  const [showIdentity, setShowIdentity] = useState(false);
  const [showGoals, setShowGoals] = useState(false);
  const [interestLimit, setInterestLimit] = useState(10);
  const [name, setName] = useState(profile.name);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [identityTags, setIdentityTags] = useState<string[]>(
    surveyIdentityTags(profile),
  );
  const [identityGroup, setIdentityGroup] = useState(
    IDENTITY_CATALOG[0]?.name ?? "Personality",
  );
  const [identityCustom, setIdentityCustom] = useState("");
  const [interests, setInterests] = useState<string[]>(profile.interests ?? []);
  const [customOpen, setCustomOpen] = useState(false);
  const [interestCategory, setInterestCategory] = useState(
    INTEREST_CATALOG[0]?.name ?? "Sports",
  );
  const [interestSubcategory, setInterestSubcategory] = useState(
    INTEREST_CATALOG[0]?.subcategories[0]?.name ?? "",
  );
  const [interestSearch, setInterestSearch] = useState("");
  const [interestCustom, setInterestCustom] = useState("");
  const [showAllInterests, setShowAllInterests] = useState(false);
  const [aspirations, setAspirations] = useState<AspirationGoal[]>(
    copyAspirationGoalsForSurvey(profile.aspiration_goals),
  );
  const [aspirationTitle, setAspirationTitle] = useState("");
  const [aspirationCategory, setAspirationCategory] = useState("Fitness");
  const [aspirationTarget, setAspirationTarget] = useState("3");
  const [savingProfile, setSavingProfile] = useState(false);

  const categories = INTEREST_CATALOG.map((category) => category.name);
  const currentInterestCategory = INTEREST_CATALOG.find(
    (category) => category.name === interestCategory,
  );
  const currentSubcategories = currentInterestCategory?.subcategories ?? [];
  const selectedInterests = useMemo(
    () => (showAllInterests ? interests : interests.slice(0, 12)),
    [interests, showAllInterests],
  );
  const matchingInterests = useMemo(() => {
    const query = interestSearch.trim().toLocaleLowerCase();
    return catalog.filter(entry => {
      if (query) return entry.search.includes(query);
      return (
        entry.category === interestCategory &&
        entry.subcategory === interestSubcategory
      );
    });
  }, [interestCategory, interestSearch, interestSubcategory]);

  function toggleValue(
    values: string[],
    setValues: (next: string[]) => void,
    value: string,
  ) {
    setValues(
      values.includes(value)
        ? values.filter((item) => item !== value)
        : [...values, value],
    );
  }

  function updateAspiration(id: string, updates: Partial<AspirationGoal>) {
    setAspirations((current) =>
      current.map((item) => (item.id === id ? { ...item, ...updates } : item)),
    );
  }

  async function saveSurvey() {
    if (savingLock.current) return;
    savingLock.current = true;
    setSavingProfile(true);
    onSavingChange?.(true);
    try {
      if (getViewerEpoch() !== epoch)
        throw new Error("Your account changed. Reopen personalization.");
      const current = requireProfileOwner(getCurrentProfile(), profile.id);
      const payload = profileEditorPayload(
        current,
        baseline,
        validateProfileEditor({
          ...baseline,
          name,
          bio,
          identity_tags: identityTags,
          interests,
          aspiration_goals: aspirations,
        }),
      );
      await act("save_profile", {
        ...payload,
        onboarding_survey_status: "completed",
      });
      if (active.current && getViewerEpoch() === epoch) {
        onProfileSaved?.(requireProfileOwner(getCurrentProfile(), profile.id));
        onComplete?.();
      }
    } finally {
      savingLock.current = false;
      if (active.current) setSavingProfile(false);
      if (active.current && getViewerEpoch() === epoch) onSavingChange?.(false);
    }
  }

  const stepCopy = [
    {
      label: "You",
      title: "Your profile",
      body: "Add a name and a few words about yourself.",
    },
    {
      label: "Interests",
      title: "What are you into?",
      body: "Pick what you’d love to do with friends.",
    },
    {
      label: "Weekly goals",
      title: "What would you like to make time for?",
      body: "Set a weekly goal if you like, or save your profile now.",
    },
  ][step];

  return (
    <View
      testID="profile-survey"
      pointerEvents={savingProfile ? "none" : "auto"}
      style={{ gap: 14 }}
    >
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {step === 0 ? (
            <UserRound size={18} color={semanticColors.accent} />
          ) : step === 1 ? (
            <Heart size={18} color={semanticColors.accent} />
          ) : (
            <Target size={18} color={semanticColors.accent} />
          )}
          <Text style={[styles.label, { color: semanticColors.accent }]}>
            {stepCopy.label} · {step + 1} of 3
          </Text>
          {step === 1 && <Text style={[styles.muted, { marginLeft: "auto" }]}>{interests.length} selected</Text>}
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Profile survey progress"
          accessibilityValue={{
            min: 1,
            max: 3,
            now: step + 1,
            text: `Step ${step + 1} of 3: ${stepCopy.label}`,
          }}
          style={{ flexDirection: "row", gap: 6 }}
        >
          {[0, 1, 2].map((number) => (
            <View
              key={number}
              style={{
                height: 4,
                flex: 1,
                borderRadius: 4,
                backgroundColor:
                  number <= step ? semanticColors.accent : colors.line,
              }}
            />
          ))}
        </View>
        {step === 0 ? (
          <View style={{ overflow: "hidden", borderRadius: 18, padding: 16, minHeight: 112,
            backgroundColor: "#162040", flexDirection: "row", gap: 12, alignItems: "flex-end" }}>
            <Postcard scene="twilight" />
            <View style={{ backgroundColor: "#151C32", borderRadius: 36, borderWidth: 2, borderColor: "#FFFFFFDC" }}>
              <ProfileAvatar profile={profile} size={56} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.h2, { color: "#FFFFFF" }]} numberOfLines={2}>
                {name.trim() || "Your name"}
              </Text>
              <Text style={[styles.muted, { color: "#FFFFFF" }]} numberOfLines={2}>
                {bio.trim() || "What’s your idea of a great day?"}
              </Text>
            </View>
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            <Text style={styles.h2}>{stepCopy.title}</Text>
            <Txt muted>{stepCopy.body}</Txt>
          </View>
        )}
      </View>

      {step === 0 && (
        <View style={{ gap: 12 }}>
          <Field
            editable={!savingProfile}
            label="Name"
            value={name}
            onChangeText={setName}
            maxLength={80}
          />
          <Field
            editable={!savingProfile}
            label="About me (optional)"
            placeholder="A few words for your friends"
            style={{ minHeight: 86 }}
            value={bio}
            onChangeText={setBio}
            maxLength={500}
            multiline
          />
          <Button
            compact
            secondary
            title={
              showIdentity
                ? "Hide identity badges"
                : "Identity badges (optional)"
            }
            onPress={() => setShowIdentity(!showIdentity)}
          />
        </View>
      )}
      {step === 0 && showIdentity && (
        <View style={styles.card}>
          <Text style={styles.h2}>Identity badges</Text>
          <Txt muted>
            Choose what you’d like friends to know.
          </Txt>
          <SurveyOptions
            options={IDENTITY_CATALOG.map((group) => group.name)}
            value={identityGroup}
            onChange={setIdentityGroup}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {IDENTITY_CATALOG.find(
              (group) => group.name === identityGroup,
            )?.tags.map((tag) => {
              const value = tagKey(identityGroup, tag);
              return (
                <SurveyChip
                  key={value}
                  label={tag}
                  selected={identityTags.includes(value)}
                  disabled={
                    !identityTags.includes(value) && identityTags.length >= 50
                  }
                  onPress={() =>
                    toggleValue(identityTags, setIdentityTags, value)
                  }
                />
              );
            })}
          </View>
          <Field
            editable={!savingProfile}
            label="Add your own identity tag"
            value={identityCustom}
            onChangeText={setIdentityCustom}
            placeholder="A detail you want people to know"
            maxLength={53}
            returnKeyType="done"
          />
          <Button
            compact
            secondary
            title="Add identity tag"
            disabled={!identityCustom.trim() || identityTags.length >= 50}
            onPress={() => {
              const value = tagKey("Other", identityCustom.trim());
              if (!identityTags.includes(value))
                setIdentityTags([...identityTags, value]);
              setIdentityCustom("");
            }}
          />
          {identityTags.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={styles.label}>YOUR SELECTED TAGS</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {identityTags.map((tag) => (
                  <SurveyChip
                    key={tag}
                    label={tag}
                    selected
                    remove
                    onPress={() =>
                      setIdentityTags(
                        identityTags.filter((item) => item !== tag),
                      )
                    }
                  />
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {step === 1 && (
        <View style={{ gap: 10 }}>
          <Field
            editable={!savingProfile}
            label="Search interests"
            value={interestSearch}
            leadingAdornment={<Search size={16} color={semanticColors.textSecondary} />}
            onChangeText={value => { setInterestSearch(value); setInterestLimit(10); }}
            placeholder="Try hiking, jazz, volunteering…"
            autoCapitalize="none"
          />
          {!interestSearch.trim() && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <SurveyOptions
                  options={categories}
                  value={interestCategory}
                  onChange={(category) => {
                    setInterestCategory(category);
                    setInterestLimit(10);
                    setInterestSubcategory(
                      INTEREST_CATALOG.find((entry) => entry.name === category)
                        ?.subcategories[0]?.name ?? "",
                    );
                  }}
                />
              </ScrollView>

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <SurveyOptions
                  options={currentSubcategories.map(
                    (subcategory) => subcategory.name,
                  )}
                  value={interestSubcategory}
                  onChange={value => { setInterestSubcategory(value); setInterestLimit(10); }}
                />
              </ScrollView>
            </>
          )}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {matchingInterests.slice(0, interestLimit).map((entry) => (
              <SurveyChip
                key={`${entry.category}:${entry.subcategory}:${entry.interest}`}
                label={entry.interest}
                selected={interests.includes(entry.interest)}
                disabled={
                  !interests.includes(entry.interest) && interests.length >= 500
                }
                onPress={() =>
                  toggleValue(interests, setInterests, entry.interest)
                }
              />
            ))}
          </View>
          {!matchingInterests.length && <Txt muted>No matches yet. You can add your own below.</Txt>}
          {matchingInterests.length > interestLimit && (
            <Button compact secondary title="More interests" onPress={() => setInterestLimit(interestLimit + 12)} />
          )}
          <Button
            compact
            secondary
            title={
              customOpen ? "Hide custom interest" : "Add your own interest"
            }
            onPress={() => setCustomOpen(!customOpen)}
          />
          {customOpen && (
            <>
              <Field
                editable={!savingProfile}
                label="Add an interest that is not listed"
                value={interestCustom}
                onChangeText={setInterestCustom}
                placeholder="Your own interest"
                maxLength={80}
                returnKeyType="done"
              />
              <Button
                compact
                secondary
                title="Add custom interest"
                disabled={!interestCustom.trim() || interests.length >= 500}
                onPress={() => {
                  const value = interestCustom.trim();
                  if (!interests.includes(value))
                    setInterests([...interests, value]);
                  setInterestCustom("");
                  setCustomOpen(false);
                }}
              />
            </>
          )}
          {interests.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={styles.label}>Your picks</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {selectedInterests.map((interest) => (
                  <SurveyChip
                    key={interest}
                    label={interest}
                    selected
                    remove
                    onPress={() =>
                      setInterests(
                        interests.filter((item) => item !== interest),
                      )
                    }
                  />
                ))}
                {!showAllInterests && interests.length > 12 && (
                  <Button
                    compact
                    secondary
                    title={`Show ${interests.length - 12} more`}
                    onPress={() => setShowAllInterests(true)}
                  />
                )}
                {showAllInterests && interests.length > 12 && (
                  <Button
                    compact
                    secondary
                    title="Show fewer"
                    onPress={() => setShowAllInterests(false)}
                  />
                )}
              </View>
            </View>
          )}
          {interests.length >= 500 && (
            <Txt muted>You can save up to 500 interests.</Txt>
          )}
        </View>
      )}

      {step === 2 && (
        <View style={{ gap: 12 }}>
          {interests.length > 0 && (
            <View style={{ backgroundColor: semanticColors.surface, padding: 14, borderRadius: 16, gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Heart size={16} color={semanticColors.accent} />
                <Text style={styles.label}>Your interests</Text>
              </View>
              <Text style={styles.body} numberOfLines={3}>
                {interests.slice(0, 5).join(" · ")}{interests.length > 5 ? ` +${interests.length - 5}` : ""}
              </Text>
            </View>
          )}
          {!!profile.aspirations?.trim() && (
            <View
              style={{
                borderLeftWidth: 3,
                borderLeftColor: colors.lime,
                paddingLeft: 10,
              }}
            >
              <Txt muted>
                Your profile keeps this note
              </Txt>
              <Txt>{profile.aspirations}</Txt>
            </View>
          )}
          {aspirations.map((aspiration) => {
            const progress = userId
              ? getAspirationProgress(
                  aspiration,
                  activities,
                  userId,
                  profile.timezone ||
                    Intl.DateTimeFormat().resolvedOptions().timeZone,
                )
              : { count: 0, streak: 0 };
            return (
              <View
                key={aspiration.id}
                style={[styles.card, { backgroundColor: colors.bg }]}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Text style={styles.label}>
                    {aspiration.category.toUpperCase()}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${aspiration.title}`}
                    onPress={() =>
                      setAspirations(
                        aspirations.filter((item) => item.id !== aspiration.id),
                      )
                    }
                    style={{
                      minWidth: 44,
                      minHeight: 44,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Trash2 size={18} color={colors.muted} />
                  </Pressable>
                </View>
                <Field
                  editable={!savingProfile}
                  label="Aspiration"
                  value={aspiration.title}
                  onChangeText={(title) =>
                    updateAspiration(aspiration.id, { title })
                  }
                  maxLength={80}
                />
                <Text style={styles.label}>Times per week</Text>
                <SurveyOptions
                  options={["1", "2", "3", "4", "5", "6", "7"] as const}
                  value={String(aspiration.target_per_week)}
                  onChange={(value) =>
                    updateAspiration(aspiration.id, {
                      target_per_week: Number(value),
                    })
                  }
                />
                <Txt muted>
                  {progress.count}/{aspiration.target_per_week} linked beacons
                  this week
                  {progress.streak > 0
                    ? ` · ${progress.streak}-week streak`
                    : ""}
                </Txt>
              </View>
            );
          })}
          <Button secondary compact title={showGoals ? "Hide goal options" : "Add a weekly goal"}
            onPress={() => setShowGoals(!showGoals)} />
          {showGoals && (
          <>
          <Field
            editable={!savingProfile}
            label="A new aspiration"
            value={aspirationTitle}
            onChangeText={setAspirationTitle}
            placeholder="For example, go for a run"
            maxLength={80}
            returnKeyType="done"
          />
          <Text style={styles.label}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <SurveyOptions
              options={categories}
              value={aspirationCategory}
              onChange={setAspirationCategory}
            />
          </ScrollView>
          <Text style={styles.label}>Times per week</Text>
          <SurveyOptions
            options={["1", "2", "3", "4", "5", "6", "7"] as const}
            value={aspirationTarget}
            onChange={setAspirationTarget}
          />
          <Button
            compact
            secondary
            title="Add aspiration"
            disabled={!aspirationTitle.trim() || aspirations.length >= 20}
            onPress={() => {
              setAspirations([
                ...aspirations,
                {
                  id: `asp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                  title: aspirationTitle.trim(),
                  category: aspirationCategory,
                  target_per_week: Number(aspirationTarget),
                },
              ]);
              setAspirationTitle("");
              setShowGoals(false);
            }}
          />
          </>
          )}
          {aspirations.length >= 20 && (
            <Txt muted>You can save up to 20 aspirations.</Txt>
          )}
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 10 }}>
        {step > 0 && (
          <View style={{ flexShrink: 1 }}>
            <Button
              compact
              secondary
              title="Back"
              disabled={savingProfile}
              onPress={() => {
                setStep(step - 1);
                onStepChange?.(step - 1);
              }}
            />
          </View>
        )}
        {step < 2 ? (
          <View style={{ flex: 1 }}>
            <Button
              compact
              title="Continue"
              disabled={savingProfile}
              onPress={() => {
                setStep(step + 1);
                onStepChange?.(step + 1);
              }}
            />
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <Action
              compact
              title="Save personalization"
              disabled={savingProfile}
              run={saveSurvey}
            />
          </View>
        )}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Not now" disabled={savingProfile}
        onPress={() => onSkip?.()} style={{ alignItems: "center", justifyContent: "center", minHeight: 44 }}>
        <Text style={{ color: semanticColors.textSecondary, fontWeight: "600" }}>Not now</Text>
      </Pressable>
    </View>
  );
}

export function ProfileSurveyContent(props: SurveyProps) {
  return <ProfileSurveyBody {...props} />;
}

export function ProfileSurvey(props: SurveyProps) {
  return (
    <Screen title="Personalize profile" eyebrow="Profile" create={false}>
      <ProfileSurveyBody {...props} />
    </Screen>
  );
}
