import React, { useEffect, useState } from "react";
import { Animated, Platform, View } from "react-native";
import { useDesignTheme, useReducedMotion } from "@/src/shared/design-system";

/** A steady center stays legible when motion is reduced or the halo fades. */
export function LiveSignal({ pulse = true }: { pulse?: boolean }) {
  const { tokens } = useDesignTheme();
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const color = tokens.availability.available.color;
  useEffect(() => {
    if (!pulse || reduced) return;
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 1100,
      isInteraction: false,
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start();
    return () => animation.stop();
  }, [progress, pulse, reduced]);
  return (
    <View accessible={false} style={{ width: 16, height: 16, alignItems: "center", justifyContent: "center" }}>
      {pulse && !reduced && (
        <Animated.View testID="beacon-live-pulse" style={{
          position: "absolute", width: 14, height: 14, borderRadius: 7, backgroundColor: color,
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.36, 0] }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.14] }) }],
        }} />
      )}
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
    </View>
  );
}
