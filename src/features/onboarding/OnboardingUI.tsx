import { BeaconMark } from "@/src/shared/BeaconMark";
import React, { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { ArrowRight, Compass, Info, Plus, X } from "lucide-react-native";
import { EmptyState, Toast, useDesignTheme } from "@/src/shared/design-system";
import { actionNoticeMessage } from "@/src/shared/actionNotice";
import { useBeacon } from "@/src/shared/store";
import { Button } from "@/src/shared/ui";
import { BeaconIllustration, type IllustrationKey } from "./illustrations";
import { getCopy, type CopyKey } from "./copy";
import { useOnboarding } from "./runtime";
import type { OnboardingKey } from "./progress";

function WelcomeCard({ onDismiss }: { onDismiss(): void }) {
  const { keys } = useOnboarding();
  const hasHosted = keys.has("success.firstBeacon.v1") || keys.has("success.firstCompletion.v1");
  return (
    <View style={{ backgroundColor: "#192247", overflow: "hidden", borderRadius: 16, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 12, gap: 7 }}>
      <View pointerEvents="none" aria-hidden style={{ position: "absolute", right: -16, top: -36, width: 160, height: 160, alignItems: "center", justifyContent: "center" }}>
        {[76, 116, 156].map(size => (
          <View key={size} style={{
            position: "absolute", width: size, height: size, borderRadius: size / 2,
            borderWidth: 1, borderColor: "#9AB9FF28",
          }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <BeaconMark size={28} />
        <Text accessibilityRole="header" style={{ flex: 1, color: "white", fontSize: 19, lineHeight: 24, fontWeight: "700" }}>
          {hasHosted ? "Your next plan" : "Your first plan"}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss welcome" onPress={onDismiss}
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -8 }}>
          <X size={19} color="#DDE6FF" />
        </Pressable>
      </View>
      <Text style={{ fontSize: 14, lineHeight: 20, color: "#DAE3FA" }}>
        {hasHosted
          ? "Find a Beacon to join, or tap + to host another."
          : "Join a public Beacon or tap + to invite friends to your own."}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Explore Beacons" onPress={() => router.push("/browse-beacons")}
          style={({ pressed }) => ({
            flexGrow: 1, flexDirection: "row", justifyContent: "center", alignItems: "center",
            minHeight: 46, gap: 5, paddingHorizontal: 9, borderRadius: 12, backgroundColor: pressed ? "#99D8CE" : "#A2F2DB",
          })}>
          <Text style={{ color: "#112442", fontSize: 14, fontWeight: "700", flexShrink: 1 }}>Explore Beacons</Text>
          <ArrowRight size={16} color="#112442" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Show me around"
          onPress={() => router.push({ pathname: "/help", params: { tour: "yes" } })}
          style={({ pressed }) => ({ flexDirection: "row", flexGrow: 1, gap: 5, minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
          <Compass size={16} color="#DDE6FF" />
          <Text style={{ color: "#DDE6FF", fontWeight: "600", flexShrink: 1 }}>Tour</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function SemanticEmpty({
  name,
  illustration,
  density = "section",
  action,
  secondaryActions,
  personality = false,
}: {
  name: CopyKey;
  illustration?: IllustrationKey;
  density?: "hero" | "section" | "inline";
  action?: { label: string; onPress: () => void };
  secondaryActions?: { label: string; onPress: () => void }[];
  personality?: boolean;
}) {
  const { tone, quips } = useOnboarding();
  const { userId } = useBeacon();
  const content = getCopy(name, tone, userId ?? "beacon", personality && quips);
  return (
    <EmptyState
      density={density}
      title={content.title}
      body={content.body + (content.quip ? `\n${content.quip}` : "")}
      icon={
        illustration ? (
          <BeaconIllustration
            name={illustration}
            size={density === "hero" ? 120 : 36}
          />
        ) : undefined
      }
      action={action}
      secondaryActions={secondaryActions}
    />
  );
}
export function HomeInvitation({ welcome }: { welcome: boolean }) {
  const { mark, status, retry } = useOnboarding();
  const { colors, tokens } = useDesignTheme();
  return (
    <View testID={welcome ? "onboarding-welcome" : "onboarding-returning"}>
      {welcome ? (
        <WelcomeCard onDismiss={() => void mark("welcome.dismissed.v1")} />
      ) : (
        <View style={{ gap: 4 }}>
          <Text style={{ ...tokens.type.secondary, color: colors.textSecondary }}>No upcoming Beacons</Text>
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <Button compact secondary title="Create Beacon" icon={<Plus size={16} />}
              onPress={() => router.push({ pathname: "/create", params: { editor: "yes" } })} />
            <Pressable accessibilityRole="button" onPress={() => router.push("/browse-beacons")}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 6, opacity: pressed ? 0.65 : 1 })}>
              <Text style={{ color: colors.accent, fontWeight: "600" }}>Explore Beacons</Text>
            </Pressable>
          </View>
        </View>
      )}
      {status === "error" ? (
        <Text
          style={{
            color: colors.textSecondary,
            ...tokens.type.caption,
            padding: 8,
          }}
        >
          Tips are saved for this visit. Account progress is temporarily
          unavailable.
        </Text>
      ) : null}
      {status === "error" ? (
        <Button secondary compact title="Retry saving tips" onPress={retry} />
      ) : null}
    </View>
  );
}
export const tipCopy = {
  ping: "A Ping checks who's interested before you commit to a plan.",
  vote: "Compare options together. Only eligible votes count.",
  plan: "Link multiple Beacons into one outing.",
  visibility: "Visibility controls who can see it. Invitations are separate.",
  sonar:
    "Location sharing is optional, temporary and limited to your chosen people.",
  routine: "Repeat a Plan or Beacon on a schedule.",
} as const;
let showedSessionTip = false;

export function ContextTip({ name, proactive = false }: { name: keyof typeof tipCopy; proactive?: boolean }) {
  const { keys, status, mark, firstEntrySession } = useOnboarding();
  const { demo } = useBeacon();
  const { colors, tokens } = useDesignTheme();
  const [showTip, setShowTip] = useState(false);
  const key: OnboardingKey = `tip.${name}.v1`;
  const eligible = status === "ready" && !keys.has(key);
  useFocusEffect(useCallback(() => {
    if (!proactive || !eligible || (!demo && firstEntrySession)) return;
    if (!demo && showedSessionTip) return;
    if (!demo) showedSessionTip = true;
    setShowTip(true);
  }, [demo, eligible, firstEntrySession, proactive]));

  if (!proactive) {
    return <Text style={{ color: colors.textSecondary, ...tokens.type.secondary }}>{tipCopy[name]}</Text>;
  }
  if (!eligible || !showTip || (!demo && firstEntrySession)) return null;
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 8,
        alignItems: "center",
        paddingVertical: 8,
      }}
    >
      <Info size={16} color={colors.textSecondary} />
      <Text
        style={{
          flex: 1,
          color: colors.textSecondary,
          ...tokens.type.secondary,
        }}
      >
        {tipCopy[name]}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Dismiss ${name} tip`}
        onPress={() => void mark(key)}
        style={{
          minWidth: 44,
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <X size={16} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}
export function FirstSuccessNotice() {
  const { success, dismissSuccess, tone, quips } = useOnboarding();
  const { actionNotice, dismissActionNotice } = useBeacon();
  const dismiss = useCallback(() => {
    dismissActionNotice();
    dismissSuccess();
  }, [dismissActionNotice, dismissSuccess]);
  const message = actionNotice
    ? actionNoticeMessage(actionNotice.kind, quips, actionNotice.id)
    : success
      ? getCopy(success.replace(/\.v1$/, "") as CopyKey, tone, "success", quips).title
      : null;
  if (!message) return null;
  return (
    <View
      pointerEvents="box-none"
      testID="first-success"
      style={{
        position: "absolute",
        alignSelf: "center",
        width: "92%",
        maxWidth: 420,
        bottom: 100,
        zIndex: 50,
      }}
    >
      <Toast key={actionNotice?.id ?? success} visible message={message} tone="success" onDismiss={dismiss} />
    </View>
  );
}
