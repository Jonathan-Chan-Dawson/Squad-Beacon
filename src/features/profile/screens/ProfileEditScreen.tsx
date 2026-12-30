import { rewardsHref } from "@/src/features/beacons/rewardLooks";
import { ChatKeyboardFrame } from "@/src/features/messages/ChatKeyboard";
import { AvatarStudio, PortraitStage } from "../components/AvatarStudio";
import {
  Chip,
  GlassBar,
  useDesignTheme,
  useReducedMotion,
} from "@/src/shared/design-system";
import { ConfirmDialog } from "@/src/shared/Dialogs";
import { useBeacon } from "@/src/shared/store";
import { supabase } from "@/src/shared/supabase";
import type { Profile } from "@/src/shared/types";
import { Button, Field, IconButton } from "@/src/shared/ui";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import {
  usePreventRemove,
  type NavigationAction,
} from "expo-router/react-navigation";
import { Camera, Check, ChevronDown, ChevronUp, Radio, Search, Store, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type ViewProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { prepareAvatar, uploadAvatar } from "../avatar";
import {
  EditorAspirations,
  EditorIdentity,
  EditorInterests,
} from "../components/ProfileEditorChoices";
import { ProfileAvatar } from "../ProfileAvatar";
import {
  profileEditorDraft,
  profileEditorPayload,
  requireProfileOwner,
  validateProfileEditor,
  type ProfileEditorDraft,
} from "../profileEditorDraft";
import { ProfileSurveyContent } from "../ProfileSurvey";

function EditorKeyboardFrame({ children, style, ...props }: ViewProps) {
  return (
    <ChatKeyboardFrame>
      <View {...props} style={[{ flex: 1 }, style]}>
        {children}
      </View>
    </ChatKeyboardFrame>
  );
}

export default function ProfileEditScreen() {
  const { data, userId, loading, viewerEpoch } = useBeacon();
  const { colors } = useDesignTheme();
  const profile =
    data.viewer_id === userId
      ? data.profiles.find((item) => item.id === userId)
      : undefined;
  return profile ? (
    <Editor key={`${profile.id}:${viewerEpoch}`} profile={profile} />
  ) : (
    <View
      style={{
        flex: 1,
        padding: 16,
        justifyContent: "center",
        backgroundColor: colors.bg,
      }}
    >
      <Text style={{ color: colors.textPrimary, fontSize: 16 }}>
        {loading ? "Your profile is loading." : "Your profile is unavailable."}
      </Text>
      <Button title="Close editor" secondary onPress={() => router.back()} />
    </View>
  );
}

// Keep the activity picker out of the form's render path while the user is typing.
function FeaturedBeaconPicker({ draft, disabled, choose }: {
  draft: ProfileEditorDraft;
  disabled: boolean;
  choose: (id: string | null, hidden: boolean) => void;
}) {
  const { data, userId } = useBeacon();
  const { colors } = useDesignTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(6);
  const owned = useMemo(() => data.activities.filter(item => item.owner_id === userId), [data.activities, userId]);
  const selected = owned.find(item => item.id === draft.featured_activity_id);
  const needle = query.trim().toLocaleLowerCase();
  const matches = open && needle ? owned.filter(item => item.title.toLocaleLowerCase().includes(needle)) : owned;
  const summary = draft.hide_featured ? "Hidden" : selected?.title ?? (draft.featured_activity_id ? "Unavailable Beacon" : "Automatic");
  return (
    <View style={{ gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel="Featured Beacon" accessibilityHint={summary}
        disabled={disabled} onPress={() => setOpen(!open)}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12,
          backgroundColor: pressed ? colors.surfaceSelected : colors.surface, padding: 12, borderRadius: 16 })}>
        <Radio size={19} color={colors.accent} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 15 }}>Featured Beacon</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }} numberOfLines={2}>{summary}</Text>
        </View>
        {open ? <ChevronUp size={18} color={colors.accent} /> : <ChevronDown size={18} color={colors.accent} />}
      </Pressable>
      {open && (
        <>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="Automatic" selected={!draft.hide_featured && !draft.featured_activity_id}
              style={{ flex: 1 }} disabled={disabled} onPress={() => choose(null, false)} />
            <Chip label="Hidden" selected={draft.hide_featured} style={{ flex: 1 }}
              disabled={disabled} onPress={() => choose(null, true)} />
          </View>
          {owned.length > 6 && (
            <Field label="Find a Beacon" value={query} editable={!disabled}
              leadingAdornment={<Search size={16} color={colors.textSecondary} />}
              onChangeText={value => { setQuery(value); setLimit(6); }} />
          )}
          {matches.slice(0, limit).map(item => {
            const active = !draft.hide_featured && draft.featured_activity_id === item.id;
            return (
              <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title}
                accessibilityState={{ selected: active }} disabled={disabled}
                onPress={() => { choose(item.id, false); setOpen(false); }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48,
                  paddingHorizontal: 8, paddingVertical: 6, opacity: pressed ? 0.65 : 1 })}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: active ? colors.accent : colors.textPrimary, fontWeight: "600" }}>{item.title}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {new Date(item.starts_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                  </Text>
                </View>
                {active && <Check size={17} color={colors.accent} />}
              </Pressable>
            );
          })}
          {matches.length > limit && <Button title="Show more Beacons" secondary compact onPress={() => setLimit(limit + 12)} />}
          {!matches.length && <Text style={{ color: colors.textSecondary }}>{needle ? "No matching Beacons." : "Your Beacons will appear here."}</Text>}
        </>
      )}
    </View>
  );
}

function Editor({ profile }: { profile: Profile }) {
  const { data, userId, demo, act, refresh, getCurrentProfile } = useBeacon();
  const { colors } = useDesignTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const navigation = useNavigation();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const [baseline, setBaseline] = useState(() => profileEditorDraft(profile));
  const [draft, setDraft] = useState(() => profileEditorDraft(profile));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<Awaited<ReturnType<typeof prepareAvatar>>>(null);
  const [error, setError] = useState<string | null>(null);
  const [allowExit, setAllowExit] = useState(false);
  const [exitAction, setExitAction] = useState<NavigationAction | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [retakeConfirm, setRetakeConfirm] = useState(false);
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [surveyBusy, setSurveyBusy] = useState(false);
  const [identityOpen, setIdentityOpen] = useState(false);
  const [entrance] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  const actionLock = useRef(false);
  const active = useRef(true);
  const scroll = useRef<ScrollView>(null);
  const surveyScroll = useRef<ScrollView>(null);
  const focusedSection = useRef(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const locked = busy || surveyOpen;
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (reducedMotion) entrance.setValue(1);
    else
      Animated.timing(entrance, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }).start();
  }, [entrance, reducedMotion]);
  usePreventRemove(
    !allowExit && (dirty || busy || surveyOpen),
    ({ data: pending }) => {
      if (actionLock.current || surveyBusy) return;
      if (surveyOpen) {
        setSurveyOpen(false);
        return;
      }
      setExitAction(pending.action);
      setDiscardOpen(true);
    },
  );
  useEffect(() => {
    if (allowExit) {
      if (exitAction) navigation.dispatch(exitAction);
      else if (router.canGoBack()) router.back();
      else router.replace("/profile");
    }
  }, [allowExit, exitAction, navigation]);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined" || !dirty)
      return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [dirty]);

  const update = <K extends keyof ProfileEditorDraft>(
    field: K,
    value: ProfileEditorDraft[K],
  ) => {
    if (!actionLock.current && !surveyOpen)
      setDraft((current) => ({ ...current, [field]: value }));
  };
  const updateInterests = useCallback((interests: string[]) => {
    if (!actionLock.current && !surveyOpen)
      setDraft(current => ({ ...current, interests }));
  }, [surveyOpen]);
  const focusSection = useCallback(
    (name: string, y: number) => {
      if (!focusedSection.current && name === section) {
        focusedSection.current = true;
        requestAnimationFrame(() =>
          scroll.current?.scrollTo({
            y: Math.max(0, y - 12),
            animated: !reducedMotion,
          }),
        );
      }
    },
    [reducedMotion, section],
  );
  const currentProfile = () =>
    requireProfileOwner(getCurrentProfile(), profile.id);
  async function save() {
    if (actionLock.current || surveyOpen) return;
    actionLock.current = true;
    setBusy(true);
    setError(null);
    try {
      const validated = validateProfileEditor(draft);
      await act(
        "save_profile",
        profileEditorPayload(currentProfile(), baseline, validated),
      );
      if (active.current) {
        setBaseline(validated);
        setDraft(validated);
        setAllowExit(true);
      }
    } catch (failure) {
      if (active.current)
        setError(
          failure instanceof Error
            ? failure.message
            : "Could not save your profile. Try again.",
        );
    } finally {
      actionLock.current = false;
      if (active.current) setBusy(false);
    }
  }
  async function changePhoto() {
    if (actionLock.current || surveyOpen || demo || !supabase) return;
    actionLock.current = true;
    setBusy(true);
    setUploading(true);
    setError(null);
    try {
      const viewerId = currentProfile().id;
      if (!pendingPhoto) {
        const prepared = await prepareAvatar();
        if (active.current && getCurrentProfile()?.id === viewerId) setPendingPhoto(prepared);
        return;
      }
      await uploadAvatar(viewerId, pendingPhoto.bytes);
      setPendingPhoto(null);
      if (!active.current || getCurrentProfile()?.id !== viewerId) return;
      await refresh();
      if (active.current && getCurrentProfile()?.id === viewerId)
        setDraft((current) => ({ ...current, avatar_style: "photo" }));
    } catch (failure) {
      if (active.current)
        setError(
          failure instanceof Error
            ? failure.message
            : "Could not upload your photo.",
        );
    } finally {
      actionLock.current = false;
      if (active.current) {
        setBusy(false);
        setUploading(false);
      }
    }
  }
  function openSurvey() {
    if (actionLock.current) return;
    if (dirty) setRetakeConfirm(true);
    else setSurveyOpen(true);
  }
  function discardAndRetake() {
    try {
      const clean = profileEditorDraft(currentProfile());
      setBaseline(clean);
      setDraft(clean);
      setRetakeConfirm(false);
      setSurveyOpen(true);
    } catch (failure) {
      setRetakeConfirm(false);
      setError(
        failure instanceof Error
          ? failure.message
          : "Reopen your profile editor.",
      );
    }
  }
  const heading = (title: string, body?: string) => (
    <View style={{ gap: 4 }}>
      <Text
        accessibilityRole="header"
        style={{ color: colors.textPrimary, fontSize: 17, letterSpacing: -0.3, fontWeight: "700" }}
      >
        {title}
      </Text>
      {body && (
        <Text
          style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18 }}
        >
          {body}
        </Text>
      )}
    </View>
  );
  const closeButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close editor"
      disabled={locked}
      onPress={() => {
        if (dirty) {
          setExitAction(null);
          setDiscardOpen(true);
        } else setAllowExit(true);
      }}
      style={{
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <X size={24} color={colors.textPrimary} />
    </Pressable>
  );
  const photoPreview = {
    ...profile,
    avatar_seed: draft.avatar_seed,
    avatar_style: draft.avatar_style,
  };
  return (
    <EditorKeyboardFrame
      testID="profile-editor"
      style={{ flex: 1, backgroundColor: colors.bg }}
    >
      <View
        style={{
          paddingTop: insets.top,
          paddingHorizontal: 10,
          paddingBottom: 4,
          backgroundColor: colors.surface,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        {closeButton}
        <Text
          accessibilityRole="header"
          style={{ flex: 1, color: colors.textPrimary, textAlign: "center", fontSize: 18, fontWeight: "700" }}
        >
          Edit profile
        </Text>
        <IconButton label="Shop profile looks" disabled={locked} onPress={() => router.push(rewardsHref("profile", userId ?? undefined))}>
          <Store size={19} color={colors.accent} />
        </IconButton>
      </View>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: 16, paddingTop: 12, width: "100%", maxWidth: 640, alignSelf: "center", paddingBottom: 24 }}
      >
        <Animated.View
          style={{
            gap: 20,
            opacity: entrance,
            transform: [
              {
                translateY: entrance.interpolate({
                  inputRange: [0, 1],
                  outputRange: [8, 0],
                }),
              },
            ],
          }}
        >
          <View style={{ gap: 8 }} accessibilityLabel="Your avatar">
            {draft.avatar_style === "illustrated" ? (
              <AvatarStudio seed={draft.avatar_seed} original={baseline.avatar_seed} disabled={locked}
                onChange={(seed) => update("avatar_seed", seed)} />
            ) : (
              <PortraitStage>
                <ProfileAvatar profile={photoPreview} size={90} />
              </PortraitStage>
            )}
            {!demo && supabase && profile.avatar_updated_at && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Chip
                label="Styled avatar"
                selected={draft.avatar_style === "illustrated"}
                disabled={locked}
                onPress={() => update("avatar_style", "illustrated")}
              />
                <Chip
                  label="Profile photo"
                  selected={draft.avatar_style === "photo"}
                  disabled={locked}
                  onPress={() => update("avatar_style", "photo")}
                />
            </View>
            )}
            {!demo && !!supabase && (
              <Button
                compact
                accessibilityLabel="Upload profile photo"
                title={uploading ? "Preparing…" : profile.avatar_updated_at ? "Change photo" : "Choose photo"}
                icon={<Camera size={17} color={colors.accent} />}
                secondary
                disabled={locked}
                onPress={() => {
                  void changePhoto();
                }}
              />
            )}
          </View>
          <View style={{ gap: 12 }}>
            <Field
              label="Name"
              value={draft.name}
              onChangeText={(value) => update("name", value)}
              maxLength={80}
              editable={!locked}
              autoComplete="name"
            />
            <Field
              label="Bio"
              placeholder="What would you love to do together?"
              style={{ minHeight: 82 }}
              value={draft.bio}
              onChangeText={(value) => update("bio", value)}
              maxLength={500}
              multiline
              editable={!locked}
            />
            <Field
              label="Lives in (optional)"
              value={draft.home}
              onChangeText={(value) => update("home", value)}
              maxLength={120}
              editable={!locked}
            />
            <Field
              label="Birthday note (optional)"
              value={draft.birthday_note}
              onChangeText={(value) => update("birthday_note", value)}
              maxLength={80}
              editable={!locked}
            />
          </View>
          <View style={{ gap: 12 }}>
            {heading("Identity badges")}
            <Button
              title={
                identityOpen
                  ? "Hide identity choices"
                  : "Choose identity badges"
              }
              secondary
              disabled={locked}
              onPress={() => setIdentityOpen(!identityOpen)}
            />
            {identityOpen ? (
              <EditorIdentity
                values={draft.identity_tags}
                onChange={(value) => update("identity_tags", value)}
                disabled={locked}
              />
            ) : draft.identity_tags.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {draft.identity_tags.map((value) => (
                  <Chip
                    key={value}
                    label={value}
                    selected
                    disabled={locked}
                    accessibilityLabel={`Remove ${value} identity badge`}
                    onPress={() =>
                      update(
                        "identity_tags",
                        draft.identity_tags.filter((tag) => tag !== value),
                      )
                    }
                  />
                ))}
              </View>
            )}
          </View>
          <View
            onLayout={(event) =>
              focusSection("interests", event.nativeEvent.layout.y)
            }
            style={{ gap: 12 }}
          >
            {heading("Interests")}
            <EditorInterests
              values={draft.interests}
              onChange={updateInterests}
              disabled={locked}
            />
          </View>
          {(section === "aspirations" || baseline.aspirations || baseline.aspiration_goals.length > 0) ? (
          <View
            onLayout={(event) =>
              focusSection("aspirations", event.nativeEvent.layout.y)
            }
            style={{ gap: 12 }}
          >
            {heading(
              "Aspirations",
              "Small weekly targets for things you want to make time for.",
            )}
            <EditorAspirations
              values={draft.aspiration_goals}
              onChange={(value) => update("aspiration_goals", value)}
              disabled={locked}
            />
            <Field
              label="Things I'd love to try"
              value={draft.aspirations}
              onChangeText={(value) => update("aspirations", value)}
              maxLength={500}
              multiline
              editable={!locked}
            />
          </View>
          ) : null}
          <View style={{ gap: 12 }}>
            {heading("More about you")}
            <Field
              label="Personality"
              value={draft.personality}
              onChangeText={(value) => update("personality", value)}
              maxLength={80}
              editable={!locked}
            />
            <Field
              label="A quote I like"
              value={draft.quote}
              onChangeText={(value) => update("quote", value)}
              maxLength={300}
              multiline
              editable={!locked}
            />
            <FeaturedBeaconPicker draft={draft} disabled={locked}
              choose={(id, hidden) => {
                if (!actionLock.current && !surveyOpen)
                  setDraft(current => ({ ...current, hide_featured: hidden, featured_activity_id: id }));
              }} />
            <Button
              title={
                profile.onboarding_survey_status === "completed"
                  ? "Edit Interests & Goals"
                  : "Personalize Profile"
              }
              secondary
              disabled={locked}
              onPress={openSurvey}
            />
          </View>
        </Animated.View>
      </ScrollView>
      <GlassBar
        testID="profile-editor-save-bar"
        style={{
          borderRadius: 0,
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: Math.max(10, insets.bottom),
          gap: 8,
        }}
      >
        {error && (
          <Text
            accessibilityRole="alert"
            style={{ color: colors.textPrimary, fontSize: 16 }}
          >
            {error}
          </Text>
        )}
        <Button
          title={busy ? "Saving…" : "Save profile"}
          icon={<Check size={18} />}
          disabled={locked || !dirty || !draft.name.trim()}
          onPress={() => {
            void save();
          }}
        />
      </GlassBar>
      <ConfirmDialog
        title="Use this photo?"
        visible={!!pendingPhoto}
        onClose={() => setPendingPhoto(null)}
        onConfirm={changePhoto}
        confirmLabel="Upload photo"
        cancelLabel="Cancel"
      >
        {pendingPhoto && <Image source={{ uri: pendingPhoto.uri }} accessibilityLabel="Profile photo preview"
          style={{ alignSelf: "center", width: 148, height: 148, borderRadius: 74 }} />}
        <Text style={{ color: colors.textSecondary }}>
          Uploading replaces your saved photo immediately. Save your profile to apply the new look.
        </Text>
      </ConfirmDialog>
      <ConfirmDialog
        title="Discard your changes?"
        visible={discardOpen}
        onClose={() => {
          setDiscardOpen(false);
          setExitAction(null);
        }}
        onConfirm={() => {
          setDiscardOpen(false);
          setAllowExit(true);
        }}
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        closeOnConfirm={false}
        destructive
      >
        <Text style={{ color: colors.textPrimary, fontSize: 16 }}>
          Your unsaved profile changes will be lost.
        </Text>
      </ConfirmDialog>
      <ConfirmDialog
        title="Open personalization?"
        visible={retakeConfirm}
        onClose={() => setRetakeConfirm(false)}
        onConfirm={discardAndRetake}
        confirmLabel="Discard changes and open"
        cancelLabel="Keep editing"
        closeOnConfirm={false}
        destructive
      >
        <Text style={{ color: colors.textPrimary, fontSize: 16 }}>
          Discard the changes in this editor before opening personalization.
        </Text>
      </ConfirmDialog>
      <Modal
        visible={surveyOpen}
        animationType={reducedMotion ? "none" : "slide"}
        presentationStyle="fullScreen"
        onRequestClose={() => {
          if (!surveyBusy) setSurveyOpen(false);
        }}
      >
        <EditorKeyboardFrame style={{ flex: 1, backgroundColor: colors.bg }}>
          <View
            style={{
              paddingTop: insets.top,
              paddingHorizontal: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text
              accessibilityRole="header"
              style={{
                color: colors.textPrimary,
                fontSize: 18,
                flex: 1,
                fontWeight: "700",
              }}
            >
              Personalize profile
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close survey"
              disabled={surveyBusy}
              onPress={() => setSurveyOpen(false)}
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={24} color={colors.textPrimary} />
            </Pressable>
          </View>
          <ScrollView
            ref={surveyScroll}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: 16,
              paddingBottom: Math.max(24, insets.bottom),
              gap: 16,
            }}
          >
            {surveyOpen && (
              <ProfileSurveyContent
                key={profile.id}
                profile={profile}
                activities={data.activities}
                mode="retake"
                onSavingChange={setSurveyBusy}
                onStepChange={() =>
                  requestAnimationFrame(() =>
                    surveyScroll.current?.scrollTo({
                      y: 0,
                      animated: !reducedMotion,
                    }),
                  )
                }
                onSkip={() => setSurveyOpen(false)}
                onProfileSaved={(saved) => {
                  const clean = profileEditorDraft(saved);
                  setBaseline(clean);
                  setDraft(clean);
                  setSurveyOpen(false);
                }}
              />
            )}
          </ScrollView>
        </EditorKeyboardFrame>
      </Modal>
    </EditorKeyboardFrame>
  );
}
