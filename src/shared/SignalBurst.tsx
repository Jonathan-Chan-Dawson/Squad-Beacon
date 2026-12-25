import React, { useEffect, useMemo } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import { Sparkle } from "lucide-react-native";
import { useDesignTheme, useReducedMotion } from "./design-system";

/** One short, decorative pulse. Never delays navigation or captures touches. */
export function SignalBurst({ children, size = 80 }: { children: React.ReactNode; size?: number }) {
  const { colors } = useDesignTheme();
  const reduced = useReducedMotion();
  const progress = useMemo(() => new Animated.Value(1), []);
  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 650, easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced]);
  const scale = progress.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0.85, 1.09, 1] });
  return (
    <View testID="signal-burst" aria-hidden pointerEvents="none"
      style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ position: "absolute", width: size, height: size, borderRadius: size / 2,
        borderColor: colors.accent, borderWidth: 2, opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
        transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.35] }) }] }} />
      <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
      {[-0.7, 0.55, 2.6, 3.9].map((angle, i) => {
        const color = i % 2 ? colors.accent : colors.success;
        const radius = progress.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.28, 0.58, 0.52] });
        return (
          <Animated.View key={angle} style={{ position: "absolute", transform: [
            { translateX: Animated.multiply(radius, size * Math.cos(angle)) },
            { translateY: Animated.multiply(radius, size * Math.sin(angle)) },
            { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["-60deg", "0deg"] }) },
          ] }}>
            <Sparkle size={size * (i % 2 ? 0.12 : 0.18)} color={color} fill={color} />
          </Animated.View>
        );
      })}
    </View>
  );
}
