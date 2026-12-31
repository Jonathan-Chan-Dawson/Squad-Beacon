import { pendingInvitationRows } from "@/src/features/people/communication";
import { PersonalMembershipSummary } from "../components/PremiumEntry";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, Share, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tabBarClearance } from "@/src/theme";
import { Share2, Pencil, Settings, Sparkles, UserRoundPlus, X } from "lucide-react-native";
import { useBeacon } from "@/src/shared/store";
import { LoginToUse } from "@/src/features/auth/LoginToUse";
import {
  Action,
  Button,
  IconButton,
  Screen,
  Sheet,
  Txt,
  useTheme,
} from "@/src/shared/ui";
import { Skeleton, useReducedMotion } from "@/src/shared/design-system";
import { useSpontaneityEntry } from "@/src/features/beacons/spontaneity/SpontaneityEntry";
import { setCreationDraftField, startCreationDraft } from "@/src/features/beacons/socialPlanningSession";
import { ChatKeyboardFrame } from "@/src/features/messages/ChatKeyboard";
import { ProfileSurveyContent } from "../ProfileSurvey";
import { InviteQR } from "@/src/features/people/InviteQR";
import { friendInviteMessage } from "@/src/features/people/friendInvite";
import { MiniBeaconControls } from "../components/MiniBeaconControls";
import type { MiniBeaconNote } from "../miniBeaconNotes";
import { beaconScoreTier } from "../beaconScore";
import { useBeaconScore } from "../useBeaconScore";
import {
  ProfileExperience,
  type ProfileTab,
} from "../components/ProfileExperience";
export default function ProfileScreen() {
  const { userId, viewerEpoch, demo } = useBeacon();
  return <ProfileScreenBody key={`${userId}:${viewerEpoch}:${demo}`} />;
}

function ProfileScreenBody() {
  const { data, userId, loading, refresh, demo } = useBeacon();
  const { semanticColors: colors, styles } = useTheme();
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [surveyBusy, setSurveyBusy] = useState(false);
  const [surveyScrollRequest, setSurveyScrollRequest] = useState<{
    y: number;
    sequence: number;
  }>();
  const [saved, setSaved] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const score = useBeaconScore(userId, demo);
  const { index: stageIndex } = beaconScoreTier(score.points);
  const [dotToast, setDotToast] = useState<{ message: string; egg?: MiniBeaconNote; notice?: boolean; retry?: () => void } | null>(null);
  const [toastOpacity] = useState(() => new Animated.Value(1));
  const showMiniNotice = useCallback((message: string, retry?: () => void) => setDotToast({ message, notice: true, retry }), []);
  const dismissDotToast = useCallback(() => setDotToast(null), []);
  const openSpontaneity = useSpontaneityEntry();
  useFocusEffect(useCallback(() => dismissDotToast, [dismissDotToast]));
  useEffect(() => {
    if (!dotToast) return;
    toastOpacity.setValue(1);
    const fade = Animated.timing(toastOpacity, { toValue: 0, duration: 260, useNativeDriver: true });
    const timeout = setTimeout(() => {
      if (reducedMotion) dismissDotToast();
      else fade.start(({ finished }) => { if (finished) dismissDotToast(); });
    }, dotToast.retry || dotToast.egg?.idea ? 8000 : dotToast.egg ? 5500 : 2800);
    return () => {
      clearTimeout(timeout);
      fade.stop();
    };
  }, [dotToast, dismissDotToast, reducedMotion, toastOpacity]);
  const announcedStage = useRef<number | null>(null);
  useEffect(() => {
    if (!score.synced) return;
    const frame = requestAnimationFrame(() => {
      const previous = announcedStage.current;
      announcedStage.current = stageIndex;
      if (previous !== null && stageIndex > previous)
        setDotToast({ message: `Level ${stageIndex + 1} unlocked` });
    });
    return () => cancelAnimationFrame(frame);
  }, [score.synced, stageIndex]);
  function openToastQuest() {
    const idea = dotToast?.egg?.idea;
    dismissDotToast();
    if (idea && userId) {
      const token = startCreationDraft(userId);
      setCreationDraftField(userId, token, "title", idea.title);
      setCreationDraftField(userId, token, "description", idea.description);
      router.push({ pathname: "/create", params: { editor: "yes", planSession: token } });
      return;
    }
    openSpontaneity();
  }
  const params = useLocalSearchParams<{ section?: string }>();
  const [tab, setTab] = useState<ProfileTab>(
    params.section === "aspirations" || params.section === "About"
      ? "About"
      : params.section === "Beacons" ? "Beacons" : "Overview",
  );
  const [sectionScroll, setSectionScroll] = useState<{
    y: number;
    sequence: number;
  }>();
  const displayedTab = params.section === "aspirations" ? "About" : tab;
  const focusAspirations = useCallback(
    (y: number) => {
      if (params.section !== "aspirations") return;
      setTab("About");
      setSectionScroll({ y, sequence: Date.now() });
      router.setParams({ section: undefined });
    },
    [params.section],
  );
  const profile =
    data.viewer_id === userId
      ? data.profiles.find((p) => p.id === userId)
      : undefined;
  const friendRequests = pendingInvitationRows(data, userId).friends.length;
  const personalizationEntry =
    profile && profile.onboarding_survey_status !== "completed" ? (
      <View
        testID="profile-personalization-entry"
        style={[styles.card, { gap: 8 }]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Sparkles size={20} color={colors.accent} />
          <Text style={styles.h2}>Make it yours</Text>
        </View>
        <Txt muted>Tell friends what you’d love to do together.</Txt>
        <Button
          compact
          secondary
          title="Personalize Profile"
          onPress={() => {
            setSaved(false);
            setSurveyOpen(true);
          }}
        />
      </View>
    ) : null;
  return (
    <View style={{ flex: 1 }}>
    <Screen
      title="Profile"
      eyebrow=""
      compactHeader
      create={false}
      scrollStateKey={`${userId}:${tab}`}
      scrollRequest={sectionScroll}
      headerAction={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {friendRequests > 0 ? (
            <IconButton label={`Friend requests, ${friendRequests} pending`} onPress={() => router.push({ pathname: "/responses", params: { scope: "profile" } })}>
              <UserRoundPlus size={20} color={colors.textPrimary} />
            </IconButton>
          ) : null}
          <IconButton label="Settings" onPress={() => router.push("/settings")}>
            <Settings size={22} color={colors.textPrimary} />
          </IconButton>
        </View>
      }
    >
      {profile || !userId ? (
        <ProfileExperience
          key={profile?.id ?? "signed-out"}
          profile={profile}
          tab={displayedTab}
          onTabChange={setTab}
          onAspirationPosition={focusAspirations}
          progression={profile && <MiniBeaconControls onNotice={showMiniNotice} xp={score.synced ? score.points : undefined} onEasterEgg={(egg) => setDotToast({ message: egg.message, egg })} />}
          overviewAccessory={profile ? <View testID="profile-membership-section"><PersonalMembershipSummary /></View> : undefined}
          actions={profile ? (
            <>
              <Button
                title="Edit profile"
                compact
                icon={<Pencil size={16} color={colors.onAccent} />}
                onPress={() => router.push("/profile/edit")}
              />
              <Button
                title="Share profile"
                icon={<Share2 size={16} color={colors.accent} />}
                compact
                secondary
                onPress={() => setShareOpen(true)}
              />
              {personalizationEntry && (
                <View style={{ width: "100%", minWidth: 0 }}>
                  {personalizationEntry}
                </View>
              )}
            </>
          ) : (
            <View style={{ width: "100%" }}>
              <LoginToUse destination="/profile" params={{ section: displayedTab }} preview="profile" detail="Log in to personalize and share your profile." />
            </View>
          )
          }
        />
      ) : loading ? (
        <View style={{ gap: 18 }} accessibilityLabel="Loading profile">
          <View style={{ flexDirection: "row", gap: 14 }}>
            <Skeleton width={96} height={96} borderRadius={48} />
            <View style={{ flex: 1, gap: 10 }}>
              <Skeleton height={30} />
              <Skeleton height={18} width="60%" />
            </View>
          </View>
          <Skeleton height={70} />
          <Skeleton height={100} />
          <Skeleton height={246} />
        </View>
      ) : (
        <>
          <Txt muted>Your profile is unavailable right now.</Txt>
          <Button title="Retry profile" onPress={() => void refresh()} />
        </>
      )}
      {saved && (
        <View accessibilityLiveRegion="polite">
          <Txt>Your profile is looking good.</Txt>
        </View>
      )}
      <Modal
        visible={surveyOpen && !!profile}
        animationType={reducedMotion ? "none" : "slide"}
        presentationStyle="fullScreen"
        onRequestClose={() => {
          if (!surveyBusy) setSurveyOpen(false);
        }}
      >
        <ChatKeyboardFrame>
          <Screen
            title="Personalize profile"
            eyebrow="OPTIONAL"
            compactHeader
            create={false}
            scrollRequest={surveyScrollRequest}
            headerAction={
              <IconButton
                label="Close personalization"
                disabled={surveyBusy}
                onPress={() => setSurveyOpen(false)}
              >
                <X size={22} color={colors.textPrimary} />
              </IconButton>
            }
          >
            <Txt muted>
              Location sharing stays unchanged.
            </Txt>
            {surveyOpen && profile && (
              <ProfileSurveyContent
                profile={profile}
                activities={data.activities}
                mode="retake"
                onSavingChange={setSurveyBusy}
                onStepChange={() =>
                  setSurveyScrollRequest((current) => ({
                    y: 0,
                    sequence: (current?.sequence ?? 0) + 1,
                  }))
                }
                onSkip={() => setSurveyOpen(false)}
                onComplete={() => {
                  setSurveyOpen(false);
                  setSaved(true);
                }}
              />
            )}
          </Screen>
        </ChatKeyboardFrame>
      </Modal>
      <Sheet
        title="Share profile"
        visible={shareOpen && !!profile}
        onClose={() => setShareOpen(false)}
      >
        {profile && (
          <>
            <InviteQR username={profile.username} />
            <Txt muted>Invite someone to connect with @{profile.username}.</Txt>
            <Action
              title="Share invitation link"
              run={async () => {
                try {
                  await Share.share({ message: friendInviteMessage(profile.username) });
                } catch {
                  throw new Error("Select and copy the link below the QR code.");
                }
              }}
            />
          </>
        )}
      </Sheet>
    </Screen>
      {dotToast ? (
        <View pointerEvents="box-none" style={{ position: "absolute", bottom: tabBarClearance(insets.bottom) + 16, left: 16, right: 16, alignItems: "center", zIndex: 10 }}>
          <Animated.View testID="profile-dot-toast" style={{
            width: "100%", maxWidth: 360, flexDirection: "row", alignItems: "flex-start",
            paddingLeft: 14, paddingRight: 4, paddingVertical: 4, borderRadius: 16,
            backgroundColor: colors.surfaceRaised, borderColor: colors.border, borderWidth: 1, opacity: toastOpacity,
          }}>
            <View style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
              <Text accessibilityLiveRegion="polite" style={{ color: colors.textPrimary, fontSize: 13 }}>
                {dotToast.message}
              </Text>
              {!dotToast.notice && (!dotToast.egg || dotToast.egg.idea) && (
                <Pressable accessibilityRole="button" onPress={openToastQuest}
                  style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
                  <Text style={{ color: colors.accent, fontSize: 13, fontWeight: "600" }}>
                    {dotToast.egg ? "Try this Beacon idea" : "Surprise me"}
                  </Text>
                </Pressable>
              )}
            </View>
            {dotToast.retry && <Pressable accessibilityRole="button" onPress={() => { dismissDotToast(); dotToast.retry?.(); }}
              style={{ minHeight:44, paddingHorizontal:8, justifyContent:"center" }}>
              <Text style={{color:colors.accent,fontWeight:"700"}}>Retry</Text>
            </Pressable>}
            <IconButton label="Dismiss Mini Beacon note" onPress={dismissDotToast}>
              <X size={16} color={colors.textSecondary} />
            </IconButton>
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}
