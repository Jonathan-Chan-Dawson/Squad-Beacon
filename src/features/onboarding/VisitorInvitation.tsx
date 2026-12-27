import { useEffect, useId, useState } from "react";
import { router } from "expo-router";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { ArrowRight, CirclePlay, Radio, X } from "lucide-react-native";
import { useTheme } from "@/src/shared/ui";
import { enableGuestTips, finishVisitorWelcome, noteVisitorWelcomeSeen, visitorWelcomeHandled } from "./visitorEntry";

function Evening() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <View pointerEvents="none" aria-hidden style={{ width: "100%", aspectRatio: 400 / 150, overflow: "hidden" }}>
      <Svg width="100%" height="100%" viewBox="0 0 400 186" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id={id} x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset="20%" stopColor="#192247" /><Stop offset="50%" stopColor="#534E98" />
            <Stop offset="80%" stopColor="#EC998D" /><Stop offset="100%" stopColor="#FADEAD" />
          </LinearGradient>
        </Defs>
        <Rect width="400" height="186" fill={"url(#" + id + ")"} />
        <Circle cx="303" cy="115" r="35" fill="#FFDBB1" />
        <Path d="M0 102 Q45 86 96 110 T195 120 Q260 95 319 129 T421 91 V186 H0Z" fill="#665A88"/>
        <Path d="M0 158V72H18V91H26V109H43V57H49V48H55V23H57V48H66V57H70V81H76V105H84V120H94V94H112V131H135V110H149V142H181V126H195V142H230V132H242V148H400V186H0" fill="#303663"/>
        <Path d="M0 139H20V117H34V128H48V145H91V125H99V136H126V145H156V158H400V186H0" fill="#151D39"/>
        {[12, 42, 78, 95, 118, 139, 168].map((x,i) => <Rect key={x} x={x} y={i % 2 ? 149 : 153} width={4} height={2} fill="#FFCCA2" />)}
        <Path d="M0 160H400V186H0Z" fill="#283059"/>
        <Path d="M243 162h91m-50 4h38m-56 3h53m-25 4h20m-44 6h33" stroke="#F3B5AB" strokeWidth="1.5" opacity=".8" />
        <Path d="M400 122 Q356 127 319 147 Q275 157 198 163 L400 169Z" fill="#151D39" />
        {[17,32,49].map((radius,i) => <Ellipse key={radius} cx={198} cy={159} rx={radius} ry={radius/5} fill="none" stroke="#76F7D9" strokeWidth={1.6} opacity={1-i*.26}/>)}
        <Path d="M198 156L185 94H211Z" fill="#9AFBE3" opacity=".38"/>
        <Circle cx={198} cy={94} r={23} fill="#182345" stroke="#8DFADF" strokeWidth={2} />
        <Path d="M188 91h15v6q0 6-7 6h-1q-7 0-7-6zM203 92q9 0 1 6m-11-11v-3m5 3v-3" fill="none" stroke="#ABFFEB" strokeWidth={2} strokeLinecap="round"/>
      </Svg>
    </View>
  );
}

export function VisitorInvitation() {
  const { semanticColors: colors } = useTheme();
  const { width } = useWindowDimensions();
  const [show, setShow] = useState(() => !visitorWelcomeHandled());
  useEffect(() => { if (show) noteVisitorWelcomeSeen(); }, [show]);
  function dismiss() {
    finishVisitorWelcome();
    setShow(false);
  }
  if (!show) return (
    <View testID="guest-landing" style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <Radio size={22} color={colors.accent} />
      <Text style={{ flexGrow: 1, fontSize: 17, fontWeight: "700", color: colors.textPrimary }}>Squad Beacon</Text>
      <Pressable accessibilityRole="button" onPress={() => router.push("/auth/sign-in")}
        style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}>
        <Text style={{ color: colors.accent, fontWeight: "600" }}>Sign in</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Create account"
        onPress={() => router.push({ pathname: "/auth/sign-in", params: { mode: "create" } })}
        style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.accent }}>
        <Text style={{ color: colors.onAccent, fontWeight: "700" }}>Join</Text>
      </Pressable>
    </View>
  );
  return (
    <Animated.View entering={FadeIn.duration(260).reduceMotion(ReduceMotion.System)}
      testID="visitor-invitation" style={{ gap: 10 }}>
      <View style={{ borderRadius: 18, overflow: "hidden", backgroundColor: "#192247" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 16, paddingRight: 4, paddingTop: 4 }}>
          <Radio color="#91F5DB" size={19} />
          <Text style={{ color: "#AEF8E7", fontSize: 15, flex: 1, fontWeight: "700" }}>Squad Beacon</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Take a quick tour"
            onPress={() => { enableGuestTips(); dismiss(); router.navigate({ pathname: "/(tabs)", params: { mapDiscovery: "yes" } }); }}
            style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 6, opacity: pressed ? 0.7 : 1 })}>
            <CirclePlay color="#D5DBF6" size={16} />
            <Text style={{ color: "#D5DBF6", fontWeight: "600" }}>Tour</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss introduction" onPress={dismiss}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <X color="#D5DBF6" size={20} />
          </Pressable>
        </View>
        <Text accessibilityRole="header" style={{ color: "white", fontWeight: "800", letterSpacing: -1,
          fontSize: width < 355 ? 27 : 30, lineHeight: width < 355 ? 31 : 35, paddingHorizontal: 16, marginTop: 4 }}>
          {"See who’s free.\nMake a plan."}
        </Text>
        <Text style={{ color: "#D7DBF4", fontSize: 15, lineHeight: 21, marginTop: 8, paddingHorizontal: 16 }}>
          Send a Ping to ask who’s in. Share a time and place with a Beacon.
        </Text>
        <Evening />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Create account" onPress={() => { dismiss(); router.push({ pathname: "/auth/sign-in", params: { mode: "create" } }); }}
          style={({ pressed }) => ({ flexGrow: 2, padding: 12, minHeight: 50, borderRadius: 12, backgroundColor: colors.accent,
            flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.7 : 1 })}>
          <Text style={{ color: colors.onAccent, fontWeight: "700", fontSize: 15 }}>Create account</Text>
          <ArrowRight size={18} color={colors.onAccent} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => { dismiss(); router.push("/auth/sign-in"); }}
          style={({ pressed }) => ({ flexGrow: 1, padding: 12, minHeight: 50, borderRadius: 12, backgroundColor: colors.surfaceRaised,
            alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
          <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 15 }}>Sign in</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}
