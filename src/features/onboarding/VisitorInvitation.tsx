import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { Postcard } from "@/src/shared/Postcard";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { ArrowRight, CirclePlay, Radio, X } from "lucide-react-native";
import { useTheme } from "@/src/shared/ui";
import { enableGuestTips, finishVisitorWelcome, noteVisitorWelcomeSeen, visitorWelcomeHandled } from "./visitorEntry";

export function VisitorInvitation() {
  const { semanticColors: colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const compact = width < 355 || height < 690;
  const [show, setShow] = useState(() => !visitorWelcomeHandled());
  useEffect(() => { if (show) noteVisitorWelcomeSeen(); }, [show]);
  // This invitation sits on Beacons. Return to it instead of stacking a second feed.
  function enter(create = false) {
    dismiss();
    router.push({ pathname: "/auth/sign-in", params: { resume: "yes", ...(create ? { mode: "create" } : {}) } });
  }
  function dismiss() {
    finishVisitorWelcome();
    setShow(false);
  }
  if (!show) return (
    <View testID="guest-landing" style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <Radio size={22} color={colors.accent} />
      <Text style={{ flexGrow: 1, fontSize: 17, fontWeight: "700", color: colors.textPrimary }}>Squad Beacon</Text>
      <Pressable accessibilityRole="button" onPress={() => enter()}
        style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}>
        <Text style={{ color: colors.accent, fontWeight: "600" }}>Sign in</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Create account"
        onPress={() => enter(true)}
        style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.accent }}>
        <Text style={{ color: colors.onAccent, fontWeight: "700" }}>Join</Text>
      </Pressable>
    </View>
  );
  return (
    <Animated.View entering={FadeIn.duration(260).reduceMotion(ReduceMotion.System)}
      testID="visitor-invitation" style={{ gap: 10 }}>
      <View style={{ overflow: "hidden", borderRadius: 24, backgroundColor: "#171937",
        minHeight: compact ? 268 : Math.min(365, height * 0.39), justifyContent: "space-between" }}>
        <Postcard scene="twilight" />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingLeft: 16, paddingRight: 4, paddingTop: 5 }}>
          <Radio color="#91F5DB" size={20} />
          <Text style={{ color: "white", fontSize: 15, flex: 1, fontWeight: "700" }}>Squad Beacon</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Take a quick tour"
            onPress={() => { enableGuestTips(); dismiss(); router.navigate({ pathname: "/(tabs)", params: { mapDiscovery: "yes" } }); }}
            style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 5, opacity: pressed ? 0.7 : 1 })}>
            <CirclePlay color="white" size={17} />
            <Text style={{ color: "white", fontWeight: "600" }}>Tour</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss introduction" onPress={dismiss}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <X color="white" size={20} />
          </Pressable>
        </View>
        <View style={{ gap: 8, padding: compact ? 16 : 20, paddingTop: 48 }}>
          <Text accessibilityRole="header" style={{ color: "white", fontWeight: "700",
            letterSpacing: -1.1, fontSize: compact ? 28 : 34, lineHeight: compact ? 32 : 38 }}>
            {"See who’s free.\nMake a plan."}
          </Text>
          <Text style={{ color: "#E6E9FF", fontSize: 14, lineHeight: 20 }}>
            Send a Ping to see who’s in. Set the time and place with a Beacon.
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Create account" onPress={() => enter(true)}
          style={({ pressed }) => ({ flexGrow: 2, padding: 12, minHeight: 50, borderRadius: 12, backgroundColor: colors.accent,
            flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.7 : 1 })}>
          <Text style={{ color: colors.onAccent, fontWeight: "700", fontSize: 15 }}>Create account</Text>
          <ArrowRight size={18} color={colors.onAccent} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => enter()}
          style={({ pressed }) => ({ flexGrow: 1, padding: 12, minHeight: 50, borderRadius: 12, backgroundColor: colors.surfaceRaised,
            alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
          <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 15 }}>Sign in</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}
