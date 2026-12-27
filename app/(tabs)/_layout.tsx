import React, { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Tabs, router, usePathname } from "expo-router";
import {
  Map,
  Radio,
  MessagesSquare,
  CircleUserRound,
  Plus,
} from "lucide-react-native";
import { useTheme } from "@/src/shared/ui";
import { BlurView } from "expo-blur";
import { MotionPressable } from "@/src/shared/MotionPressable";
import { accountReadiness } from "@/src/shared/accountReadiness";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { selectAttention } from "@/src/features/people/attention";
import { useReducedMotion } from "react-native-reanimated";
import { AccountGate } from "@/src/features/auth/AccountGate";

const tabScreenLayout: NonNullable<
  React.ComponentProps<typeof Tabs>["screenLayout"]
> = ({ route, children }) => (
  <AccountGate name={route.name}>{children}</AccountGate>
);

let createPulseConsumedThisSession = false;

const items = [
  { name: "index", label: "Map", Icon: Map },
  { name: "activities", label: "Beacons", Icon: Radio },
  { name: "squads", label: "Squads", Icon: MessagesSquare },
  { name: "profile", label: "Profile", Icon: CircleUserRound },
];

const reduceTransparency = "(prefers-reduced-transparency: reduce)";

function webSurface() {
  if (Platform.OS !== "web") return "native";
  if (/Android/i.test(navigator.userAgent)) return "android";
  return !window.matchMedia(reduceTransparency).matches &&
    (CSS.supports("backdrop-filter", "blur(1px)") ||
      CSS.supports("-webkit-backdrop-filter", "blur(1px)"))
    ? "glass"
    : "solid";
}

function subscribeSurface(update: () => void) {
  if (Platform.OS !== "web") return () => {};
  const query = window.matchMedia(reduceTransparency);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

function useTabSurface() {
  const web = React.useSyncExternalStore(
    subscribeSurface,
    webSurface,
    () => "solid",
  );
  const [glass, setGlass] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let initialPending = true;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceTransparencyChanged",
      (reduced) => {
        initialPending = false;
        setGlass(!reduced);
      },
    );
    void AccessibilityInfo.isReduceTransparencyEnabled()
      .then((reduced) => {
        if (initialPending) setGlass(!reduced);
      })
      .catch(() => {
        /* Keep the opaque surface if the preference is unavailable. */
      });
    return () => {
      initialPending = false;
      subscription.remove();
    };
  }, []);
  return {
    android: Platform.OS === "android" || web === "android",
    glass: glass || web === "glass",
  };
}

export default function TabLayout() {
  const { semanticColors, tokens, resolvedAppearance } = useTheme();
  const { android, glass } = useTabSurface();
  const dockRadius = android ? 22 : tokens.layout.tabBarHeight / 2;
  const account = useBeacon();
  const { data, userId } = account;
  const now = useNow();
  const attention = React.useMemo(
    () => selectAttention(data, userId, now),
    [data, userId, now],
  );
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const [createPulse, setCreatePulse] = useState(false);
  const [pulseProgress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (pathname !== "/" || createPulseConsumedThisSession) return;
    createPulseConsumedThisSession = true;
    if (reducedMotion) return;
    let animation: Animated.CompositeAnimation | undefined;
    const frame = requestAnimationFrame(() => {
      setCreatePulse(true);
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseProgress, {
            toValue: 1,
            duration: 620,
            useNativeDriver: true,
          }),
          Animated.timing(pulseProgress, {
            toValue: 0,
            duration: 620,
            useNativeDriver: true,
          }),
        ]),
        { iterations: 2 },
      );
      animation.start();
    });
    const timer = setTimeout(() => {
      animation?.stop();
      setCreatePulse(false);
    }, 2500);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      animation?.stop();
    };
  }, [pathname, pulseProgress, reducedMotion]);

  return (
    <>
      <Tabs
        initialRouteName="activities"
        backBehavior="initialRoute"
        screenLayout={tabScreenLayout}
        screenOptions={{ headerShown: false }}
        tabBar={({ state, navigation, insets }) =>
          accountReadiness(account).state === "needs-profile" ? null : (
            <View
              pointerEvents="box-none"
              style={{
                position: "absolute",
                left: insets.left + 12,
                right: insets.right + 12,
                bottom: Math.max(tokens.layout.tabBarGap, insets.bottom),
                alignItems: "center",
              }}
            >
              <View
                testID="tab-dock"
                style={{
                  height: tokens.layout.tabBarHeight,
                  width: "100%",
                  maxWidth: 500,
                  borderRadius: dockRadius,
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 5,
                  backgroundColor: glass
                    ? "transparent"
                    : semanticColors.surface,
                  boxShadow:
                    "0 4px 18px rgba(0, 0, 0, 0.20), 0 1px 4px rgba(0, 0, 0, 0.08)",
                }}
              >
                <View
                  pointerEvents="none"
                  style={{
                    ...StyleSheet.absoluteFill,
                    borderRadius: dockRadius,
                    overflow: "hidden",
                    borderWidth: 1,
                    borderColor:
                      resolvedAppearance === "dark"
                        ? "rgba(255,255,255,0.17)"
                        : "rgba(255,255,255,0.86)",
                  }}
                >
                  {glass && (
                    <BlurView
                      testID="tab-glass"
                      style={StyleSheet.absoluteFill}
                      intensity={78}
                      tint={
                        resolvedAppearance === "dark"
                          ? "systemMaterialDark"
                          : "systemMaterialLight"
                      }
                    >
                      <View
                        style={{
                          flex: 1,
                          backgroundColor: semanticColors.surface,
                          opacity: 0.32,
                        }}
                      />
                    </BlurView>
                  )}
                </View>
                {items.map(({ name, label, Icon }, index) => {
                  const route = state.routes.find(
                    (item) => item.name === name,
                  )!;
                  const focused = state.routes[state.index].name === name;
                  const color = focused
                    ? semanticColors.accent
                    : semanticColors.textSecondary;
                  const pending =
                    name === "activities"
                      ? attention.beacons
                      : name === "profile"
                        ? attention.profile
                        : name === "squads"
                          ? attention.chats + attention.communities
                          : 0;
                  const reason =
                    name === "activities"
                      ? "Beacon and planning actions"
                      : name === "profile"
                        ? "friend requests"
                        : "unread conversations and community requests";
                  const badgeDescription = pending
                    ? `${pending} ${reason}`
                    : undefined;
                  const descriptionId = `${name}-tab-attention-description`;
                  return (
                    <React.Fragment key={name}>
                      {index === 2 ? (
                        <MotionPressable
                          accessibilityRole="button"
                          accessibilityLabel="Create"
                          onPress={() =>
                            router.push({
                              pathname: "/create",
                              params:
                                state.routes[state.index].name === "index"
                                  ? { fromMap: "yes" }
                                  : {},
                            })
                          }
                          style={{
                            marginHorizontal: 4,
                            width: tokens.layout.createButtonSize,
                            height: tokens.layout.createButtonSize,
                            borderRadius: tokens.radius.circle,
                            backgroundColor: semanticColors.accent,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {createPulse && pathname === "/" ? (
                            <Animated.View
                              pointerEvents="none"
                              accessibilityElementsHidden
                              style={{
                                ...StyleSheet.absoluteFill,
                                borderRadius: tokens.radius.circle,
                                borderWidth: 2,
                                borderColor: semanticColors.accent,
                                opacity: pulseProgress.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0.6, 0],
                                }),
                                transform: [
                                  {
                                    scale: pulseProgress.interpolate({
                                      inputRange: [0, 1],
                                      outputRange: [1, 1.28],
                                    }),
                                  },
                                ],
                              }}
                            />
                          ) : null}
                          <Plus
                            size={26}
                            strokeWidth={2.3}
                            color={semanticColors.onAccent}
                          />
                        </MotionPressable>
                      ) : null}
                      <MotionPressable
                        accessibilityRole="tab"
                        accessibilityLabel={label}
                        accessibilityHint={badgeDescription}
                        {...(Platform.OS === "web" && badgeDescription
                          ? { "aria-describedby": descriptionId }
                          : {})}
                        accessibilityState={{ selected: focused }}
                        aria-selected={focused}
                        onPress={() => {
                          const event = navigation.emit({
                            type: "tabPress",
                            target: route.key,
                            canPreventDefault: true,
                          });
                          if (!event.defaultPrevented)
                            navigation.navigate(name);
                        }}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          height: tokens.layout.tabBarHeight - 10,
                          borderRadius: android ? 17 : 27,
                          backgroundColor: focused
                            ? semanticColors.surfaceSelected
                            : "transparent",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 3,
                        }}
                      >
                        <View
                          testID={`${name}-tab-icon`}
                          style={{
                            width: 22,
                            height: 22,
                            overflow: "visible",
                          }}
                        >
                          <Icon
                            size={22}
                            strokeWidth={focused ? 2.4 : 1.85}
                            color={color}
                          />
                          {pending > 0 ? (
                            <View
                              testID={`${name}-tab-badge`}
                              accessible={false}
                              style={{
                                position: "absolute",
                                top: -6,
                                right: -13,
                                minWidth: 16,
                                height: 16,
                                paddingHorizontal: 3,
                                borderRadius: tokens.radius.circle,
                                backgroundColor: semanticColors.accent,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {Platform.OS === "web" ? (
                                <Text
                                  nativeID={descriptionId}
                                  style={{ display: "none" }}
                                >
                                  {badgeDescription}
                                </Text>
                              ) : null}
                              <Text
                                maxFontSizeMultiplier={
                                  tokens.type.denseMaxMultiplier
                                }
                                style={{
                                  fontSize: 10,
                                  lineHeight: 12,
                                  fontWeight: tokens.type.weight.bold,
                                  color: semanticColors.onAccent,
                                }}
                              >
                                {pending > 99 ? "99+" : pending}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          maxFontSizeMultiplier={tokens.type.denseMaxMultiplier}
                          style={{
                            fontSize: 11,
                            lineHeight: 14,
                            fontWeight: focused
                              ? tokens.type.weight.semibold
                              : tokens.type.weight.medium,
                            color,
                          }}
                        >
                          {label}
                        </Text>
                      </MotionPressable>
                    </React.Fragment>
                  );
                })}
              </View>
            </View>
          )
        }
      >
        <Tabs.Screen name="index" options={{ title: "Map" }} />
        <Tabs.Screen name="activities" options={{ title: "Beacons" }} />
        <Tabs.Screen name="squads" options={{ title: "Squads" }} />
        <Tabs.Screen name="profile" options={{ title: "Profile" }} />
        <Tabs.Screen name="two" options={{ href: null }} />
      </Tabs>
    </>
  );
}
