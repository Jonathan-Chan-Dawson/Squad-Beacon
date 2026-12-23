import { BeaconMark } from "@/src/shared/BeaconMark";
import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import Animated, {
  FadeInUp,
  FadeIn,
  ReduceMotion,
} from "react-native-reanimated";
import { X } from "lucide-react-native";
import { Button, IconButton, useTheme } from "@/src/shared/ui";
import { BeaconCardArtwork } from "../beacons/components/BeaconCardArtwork";
import {
  finishVisitorWelcome,
  noteVisitorWelcomeSeen,
  visitorWelcomeHandled,
} from "./visitorEntry";

const appear = FadeIn.duration(180).reduceMotion(ReduceMotion.System);
const arrive = FadeInUp.delay(120)
  .duration(320)
  .reduceMotion(ReduceMotion.System);
const meet = FadeIn.delay(320).duration(360).reduceMotion(ReduceMotion.System);

export function VisitorInvitation() {
  const { styles, tokens, semanticColors: colors } = useTheme();
  const [show, setShow] = useState(() => !visitorWelcomeHandled());
  useEffect(() => {
    if (show) noteVisitorWelcomeSeen();
  }, [show]);
  function dismiss() {
    finishVisitorWelcome();
    setShow(false);
  }
  const signIn = (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        dismiss();
        router.push("/auth/sign-in");
      }}
      style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center" }}
    >
      <Text
        style={{
          ...tokens.type.secondary,
          fontWeight: "600",
          color: colors.accent,
        }}
      >
        Sign in
      </Text>
    </Pressable>
  );
  if (!show)
    return (
      <View style={styles.between}>
        <Text style={[styles.muted, { flex: 1 }]}>
          Make plans with your people
        </Text>
        {signIn}
      </View>
    );
  return (
    <View testID="visitor-invitation" style={[styles.card, { gap: 12 }]}>
      <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
        <Text
          accessibilityRole="header"
          style={[tokens.type.title, { color: colors.textPrimary, flex: 1 }]}
        >
          See who’s free.{"\n"}Make a plan.
        </Text>
        <IconButton label="Dismiss introduction" onPress={dismiss}>
          <X color={colors.textSecondary} size={18} />
        </IconButton>
      </View>
      <Animated.View
        entering={appear}
        style={{
          backgroundColor: colors.surfaceRaised,
          padding: 16,
          gap: 12,
          borderRadius: 14,
          overflow: "hidden",
        }}
      >
        <BeaconCardArtwork category="Social" variant="Orbit" integrated />
        <View style={styles.row}>
          <Animated.View entering={arrive}><BeaconMark size={42} /></Animated.View>
          <Text style={[styles.muted, { flex: 1 }]}>Example Beacon</Text>
        </View>
        <Text style={styles.h2}>Saturday lakefront walk</Text>
        <View style={styles.row}>
          <Animated.View entering={meet} accessible={false} style={styles.row}>
            {["M", "J"].map((name, i) => (
              <View
                key={name}
                style={{
                  marginStart: i ? -14 : 0,
                  backgroundColor: i ? colors.primary : colors.success,
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  borderWidth: 2,
                  borderColor: colors.surfaceRaised,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    color: i ? colors.onPrimary : colors.surface,
                    fontWeight: "600",
                  }}
                >
                  {name}
                </Text>
              </View>
            ))}
          </Animated.View>
          <Text style={[styles.muted, { flex: 1 }]}>10 AM · 2 going</Text>
        </View>
      </Animated.View>
      <View style={[styles.row, { flexWrap: "wrap" }]}>
        <Button
          title="Explore Beacons"
          onPress={() => {
            dismiss();
            router.push("/browse-beacons");
          }}
        />
        {signIn}
      </View>
    </View>
  );
}
