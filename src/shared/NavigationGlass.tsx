import React, { createContext, useContext, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  View,
  type ViewProps,
} from "react-native";
import { BlurTargetView, BlurView } from "expo-blur";
import { useDesignTheme } from "@/src/theme";

const transparencyQuery = "(prefers-reduced-transparency: reduce)";
const nativeAndroid = Platform.OS === "android" && Platform.Version >= 31;
type Target = React.RefObject<View | null>;
const Material = createContext({
  enabled: false,
  android: Platform.OS === "android",
});
export const useGlass = () => useContext(Material);

// One live preference for every bar, including screens retained in the stack.
export function NavigationGlassProvider({ children }: React.PropsWithChildren) {
  const [enabled, setEnabled] = useState(nativeAndroid);
  useEffect(() => {
    if (Platform.OS === "web") {
      const query = window.matchMedia(transparencyQuery);
      const supported =
        CSS.supports("backdrop-filter", "blur(1px)") ||
        CSS.supports("-webkit-backdrop-filter", "blur(1px)");
      const update = () => setEnabled(supported && !query.matches);
      update();
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    if (Platform.OS !== "ios") return;
    let pending = true;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceTransparencyChanged",
      (reduced) => {
        pending = false;
        setEnabled(!reduced);
      },
    );
    void AccessibilityInfo.isReduceTransparencyEnabled()
      .then((reduced) => {
        if (pending) setEnabled(!reduced);
      })
      .catch(() => {
        /* Unknown preferences keep the solid surface. */
      });
    return () => {
      pending = false;
      subscription.remove();
    };
  }, []);
  const value = React.useMemo(
    () => ({
      enabled,
      android:
        Platform.OS === "android" ||
        (Platform.OS === "web" &&
          typeof navigator !== "undefined" &&
          /Android/i.test(navigator.userAgent)),
    }),
    [enabled],
  );
  return <Material.Provider value={value}>{children}</Material.Provider>;
}

// Android needs a separate source view. Never capture a bar inside its own target.
export function GlassContent({
  target,
  children,
}: React.PropsWithChildren<{ target?: Target }>) {
  if (!nativeAndroid || !target) return <>{children}</>;
  return (
    <BlurTargetView ref={target} style={{ flex: 1 }}>
      {children}
    </BlurTargetView>
  );
}

export function GlassLayer({
  target,
  radius = 0,
  testID,
}: {
  target?: Target;
  radius?: number;
  testID?: string;
}) {
  const { enabled } = useGlass();
  const { colors, appearance } = useDesignTheme();
  const blur = enabled && (Platform.OS !== "android" || !!target);
  return (
    <View
      pointerEvents="none"
      style={{
        ...StyleSheet.absoluteFill,
        borderRadius: radius,
        overflow: "hidden",
      }}
    >
      {blur && (
        <BlurView
          testID={testID}
          blurTarget={Platform.OS === "android" ? target : undefined}
          blurMethod={
            Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined
          }
          style={StyleSheet.absoluteFill}
          intensity={78}
          tint={
            appearance === "dark" ? "systemMaterialDark" : "systemMaterialLight"
          }
        />
      )}
      <View
        style={{
          ...StyleSheet.absoluteFill,
          backgroundColor: colors.surface,
          opacity: blur ? (nativeAndroid ? 0.72 : appearance === "dark" ? 0.62 : 0.56) : enabled ? 0.96 : 1,
        }}
      />
      {radius > 0 && (
        <View
          style={{
            ...StyleSheet.absoluteFill,
            borderRadius: radius,
            borderWidth: 1,
            borderColor:
              appearance === "dark"
                ? "rgba(255,255,255,0.17)"
                : "rgba(255,255,255,0.86)",
          }}
        />
      )}
    </View>
  );
}

export function GlassBar({
  children,
  target,
  style,
  ...props
}: ViewProps & { target?: Target }) {
  const { colors } = useDesignTheme();
  const radius = StyleSheet.flatten(style)?.borderRadius;
  return (
    <View {...props} style={[{ borderColor: colors.border }, style]}>
      <GlassLayer
        target={target}
        radius={typeof radius === "number" ? radius : 0}
      />
      {children}
    </View>
  );
}
