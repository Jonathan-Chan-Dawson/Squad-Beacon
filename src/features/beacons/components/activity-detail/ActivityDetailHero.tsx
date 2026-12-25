import { BeaconIcon } from "../BeaconIcon";
import { BeaconCardArtwork, beaconMotif } from "@/src/features/beacons/components/BeaconCardArtwork";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Svg, { Defs, LinearGradient, Stop, Circle } from "react-native-svg";
import { ArrowLeft, Ellipsis } from "lucide-react-native";
import type { Category } from "@/src/shared/types";
import { useDesignTheme, useReducedMotion } from "@/src/shared/design-system";
import { radius, space, type } from "@/src/theme/data";
import { themeVariants } from "@/src/theme/palettes";

export type ActivityDetailHeroProps = {
  decorationAccent?: string | null;
  premiumStyle?: "standard" | "sunrise" | "ocean";
  activityId: string;
  title: string;
  category: Category;
  modeLabel: string;
  stateLabel: string;
  stateTone: "open" | "pending" | "closed" | "ended";
  chips: string[];
  demo: boolean;
  scrollY: Animated.Value;
  onBack: () => void;
  backLabel?: string;
  onOverflow: () => void;
  mapIcon?: string | null;
};

export function ActivityDetailHero({
  activityId,
  decorationAccent,
  premiumStyle,
  title,
  category,
  modeLabel,
  stateLabel,
  stateTone,
  chips,
  demo,
  scrollY,
  onBack,
  backLabel = "Back",
  onOverflow,
  mapIcon,
}: ActivityDetailHeroProps) {
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const { categories, colors, theme, appearance } =
    useDesignTheme();
  const reducedMotion = useReducedMotion();
  const [collapsedForAccessibility, setCollapsedForAccessibility] =
    useState(false);
  const collapsedForAccessibilityRef = useRef(false);
  const categoryToken = categories[category];
  const CategoryIcon = categoryToken.icon;
  const compact = screenWidth <= 375 || screenHeight <= 667;
  const expandedHeight = 176;
  const collapseDistance = expandedHeight - 56;
  useEffect(() => {
    const listener = scrollY.addListener(({ value }) => {
      const next = value >= collapseDistance * 0.45;
      if (next === collapsedForAccessibilityRef.current) return;
      collapsedForAccessibilityRef.current = next;
      setCollapsedForAccessibility(next);
    });
    return () => scrollY.removeListener(listener);
  }, [collapseDistance, scrollY]);
  const animatedHeight = scrollY.interpolate({
    inputRange: [0, collapseDistance],
    outputRange: [expandedHeight, 56],
    extrapolate: "clamp",
  });
  const expandedContentStyle = {
    opacity: scrollY.interpolate({
      inputRange: [0, 48, collapseDistance],
      outputRange: [1, 0.78, 0],
      extrapolate: "clamp" as const,
    }),
    transform: reducedMotion
      ? undefined
      : [
          {
            translateY: scrollY.interpolate({
              inputRange: [0, collapseDistance],
              outputRange: [0, -28],
              extrapolate: "clamp" as const,
            }),
          },
        ],
  };
  const collapsedTitleStyle = {
    opacity: scrollY.interpolate({
      inputRange: [collapseDistance * 0.45, collapseDistance],
      outputRange: [0, 1],
      extrapolate: "clamp" as const,
    }),
  };
  const custom = premiumStyle === "sunrise" || premiumStyle === "ocean";
  const palette = themeVariants[theme][appearance];
  const heroBackground = custom ? palette.heroBg : colors.surface;
  const heroText = custom ? palette.heroText : colors.textPrimary;
  const detailColor = custom ? palette.heroText : colors.textSecondary;

  return (
    <Animated.View
      testID="activity-detail-hero"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 5,
        elevation: 5,
        height: animatedHeight,
        minHeight: 56,
        overflow: "hidden",
        backgroundColor: heroBackground,
        borderBottomLeftRadius: radius.sheet,
        borderBottomRightRadius: radius.sheet,
      }}
    >
      {premiumStyle === "sunrise" || premiumStyle === "ocean" ? (
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 400 240"
          preserveAspectRatio="xMidYMid slice"
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient
              id="activityHeroGradient"
              x1="0"
              y1="0"
              x2="1"
              y2="1"
            >
              <Stop offset="0" stopColor={heroBackground} />
              <Stop
                offset="1"
                stopColor={
                  premiumStyle === "sunrise"
                    ? categories.Creative.color
                    : categories.Study.color
                }
                stopOpacity="0.82"
              />
            </LinearGradient>
          </Defs>
          <Circle cx="400" cy="12" r="174" fill="url(#activityHeroGradient)" />
          <Circle
            cx="355"
            cy="178"
            r="105"
            fill={categoryToken.tint}
            opacity="0.22"
          />
        </Svg>
      ) : (
        <BeaconCardArtwork category={category} accent={decorationAccent} variant={beaconMotif(activityId)} integrated />
      )}

      <View
        style={{
          position: "absolute",
          right: 18,
          bottom: -4,
          opacity: 0.13,
          transform: [{ rotate: "-12deg" }],
        }}
        pointerEvents="none"
      >
        <BeaconIcon mapIcon={mapIcon} category={category} size={112} inline />
      </View>

      <View
        style={{
          height: 56,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: space.md,
          zIndex: 2,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: custom ? "rgba(255,255,255,0.16)" : colors.surfaceRaised,
            opacity: pressed ? 0.72 : 1,
          })}
        >
          <ArrowLeft size={21} color={heroText} />
        </Pressable>
        <Animated.Text
          numberOfLines={1}
          accessibilityElementsHidden={!collapsedForAccessibility}
          style={[
            {
              position: "absolute",
              left: 68,
              right: 68,
              textAlign: "center",
              color: heroText,
              ...type.headline,
              fontWeight: type.weight.bold,
            },
            collapsedTitleStyle,
          ]}
        >
          {title}
        </Animated.Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              Platform.OS !== "web" ? "More options" : "More activity options"
            }
            onPress={onOverflow}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: custom ? "rgba(255,255,255,0.16)" : colors.surfaceRaised,
              opacity: pressed ? 0.72 : 1,
            })}
          >
            <Ellipsis size={22} color={heroText} />
          </Pressable>
        </View>
      </View>

      <Animated.View
        pointerEvents={reducedMotion ? "auto" : "none"}
        style={[
          {
            position: "absolute",
            left: space.lg,
            right: space.lg,
            bottom: compact ? 12 : 16,
            gap: space.sm,
          },
          expandedContentStyle,
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <CategoryIcon size={16} color={custom ? heroText : colors.accent} />
          <Text numberOfLines={1} style={{ flexShrink: 1, ...type.caption, color: detailColor }}>
            {[category, modeLabel, demo ? "Demo" : ""].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <Text
          accessibilityRole="header"
          accessibilityElementsHidden={collapsedForAccessibility}
          numberOfLines={2}
          style={{
            color: heroText,
            fontSize: compact ? 22 : 26,
            lineHeight: compact ? 28 : 32,
            fontWeight: type.weight.bold,
            letterSpacing: -0.4,
          }}
        >
          {title}
        </Text>
        <View style={{ flexDirection: "row", gap: 7, alignItems: "center" }}>
          <View style={{ width: 7, height: 7, borderRadius: 4,
            backgroundColor: custom ? heroText : stateTone === "open" ? colors.success : stateTone === "pending" ? colors.accent : detailColor }} />
          <Text numberOfLines={1} style={{ color: detailColor, ...type.caption, fontWeight: "600", flexShrink: 1 }}>
            {stateLabel}
          </Text>
          {!!chips.length && (
            <Text numberOfLines={1} style={{ color: detailColor, ...type.caption, flexShrink: 2 }}>
              · {chips.slice(0, 3).join(" · ")}
            </Text>
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
}
