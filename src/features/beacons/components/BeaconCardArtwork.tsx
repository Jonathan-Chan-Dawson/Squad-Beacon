import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { useDesignTheme } from "@/src/shared/design-system";
import type { Category } from "@/src/shared/types";

export const beaconArtworkStyles = [
  "Constellation",
  "Gradient",
  "Waves",
  "Minimal",
  "Orbit",
  "Stipple",
] as const;
export type BeaconArtworkStyle = (typeof beaconArtworkStyles)[number];

/** Carry the same cover from Up Next into the opened Beacon. */
export function beaconCover(category: Category) {
  if (category === "Fitness") return "park";
  if (category === "Social") return "sunset";
  return "twilight";
}

// Use the same motif for a Beacon on the map, in a feed and in its detail header.
export function beaconMotif(id: string): BeaconArtworkStyle {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (31 * hash + id.charCodeAt(i)) >>> 0;
  return (["Constellation", "Orbit", "Waves", "Stipple"] as const)[hash % 4];
}

// Distant silhouettes keep the left edge and title free of decoration.
const horizon: Record<Category, string> = {
  Fitness: "M32 74 86 31 106 46 149 4 191 39V80L148 38 109 66 86 53Z",
  Gaming: "M43 62H70V44H90V28H116V42H144V18H166V6H190V66H169V50H145V70H115V55H86V70Z",
  Study: "M48 54Q93 32 123 51Q148 17 190 12V48Q154 46 123 69Q84 49 48 54Z",
  Creative: "M48 64Q66 8 106 32T190 4V59Q160 96 118 58T48 64Z",
  Social: "M42 69Q67 25 108 54Q134 0 164 41Q180 27 190 30V72Q140 37 106 70Q72 49 42 69Z",
  Other: "M40 37Q85 10 122 38T190 12V60Q161 89 121 60T40 37Z",
};

export const accentCategories = {
  ocean: "Study",
  lime: "Social",
  sunset: "Fitness",
  berry: "Creative",
} as const;
const stars = [
  [87, 20],
  [112, 36],
  [140, 17],
  [158, 54],
  [124, 67],
  [183, 25],
] as const;

export function BeaconCardArtwork({
  category,
  accent,
  variant = "Constellation",
  quiet = false,
  radius = 0,
  integrated = false,
  tint,
}: {
  category: Category;
  accent?: string | null;
  variant?: BeaconArtworkStyle;
  quiet?: boolean;
  radius?: number;
  integrated?: boolean;
  tint?: string;
}) {
  const { colors, categories } = useDesignTheme();
  const gradient = `beacon-art-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const accentCategory =
    accent && Object.hasOwn(accentCategories, accent)
      ? accentCategories[accent as keyof typeof accentCategories]
      : category;
  const color =
    accent === "neutral" || accentCategory === "Other"
      ? colors.textSecondary
      : categories[accentCategory].color;
  const lineOpacity = quiet ? 0.13 : 0.25;
  const panelInset = integrated ? 0 : quiet ? 5 : 7;
  return (
    <View
      testID="beacon-card-artwork"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[
        StyleSheet.absoluteFill,
        { borderRadius: radius, overflow: "hidden" },
      ]}
    >
      <View
        style={{
          position: "absolute",
          top: panelInset,
          left: panelInset,
          right: panelInset,
          height: quiet ? 84 : 124,
          borderRadius: integrated ? 0 : Math.max(10, radius - panelInset),
          overflow: "hidden",
        }}
      >
        <Svg
          width={quiet ? "42%" : "54%"}
          height="100%"
          viewBox="0 0 190 100"
          preserveAspectRatio="xMaxYMin meet"
          style={{ position: "absolute", right: 0, top: 0 }}
        >
          {variant === "Gradient" ? (
            <>
              <Defs>
                <RadialGradient id={gradient} cx="100%" cy="0%" rx="92%" ry="95%">
                  <Stop offset="0" stopColor={tint ?? color} stopOpacity={0.3} />
                  <Stop offset="1" stopColor={color} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect width={190} height={100} fill={`url(#${gradient})`} />
            </>
          ) : variant !== "Minimal" || tint ? (
            <Path d={horizon[category]} fill={tint ?? color} opacity={tint ? 0.21 : quiet ? 0.08 : 0.13} />
          ) : null}
          {variant === "Constellation" && (
            <>
              <Path
                d="M87 20 112 36 140 17 183 25 158 54 124 67"
                fill="none"
                stroke={color}
                strokeOpacity={lineOpacity}
                strokeWidth={1}
              />
              {stars.map(([x, y]) => (
                <Circle
                  key={x}
                  cx={x}
                  cy={y}
                  r={x === 140 ? 5 : 2.5}
                  fill={color}
                  opacity={quiet ? 0.22 : 0.32}
                />
              ))}
            </>
          )}
          {variant === "Waves" && (
            <Path
              d="M43 30Q86 0 123 27T201 15 M55 46Q95 16 132 43T204 31 M72 61Q111 34 145 59T207 48"
              fill="none"
              stroke={color}
              strokeOpacity={lineOpacity}
              strokeWidth={1.2}
            />
          )}
          {variant === "Orbit" &&
            [15, 28, 42].map((r) => (
              <Circle
                key={r}
                cx={160}
                cy={27}
                r={r}
                fill="none"
                stroke={color}
                strokeOpacity={lineOpacity}
                strokeWidth={1}
              />
            ))}
          {variant === "Stipple" &&
            stars.flatMap(([x, y]) => [
              <Circle
                key={x}
                cx={x}
                cy={y}
                r={2.2}
                fill={color}
                opacity={lineOpacity}
              />,
              <Circle
                key={-x}
                cx={x + 10}
                cy={y + 13}
                r={1.5}
                fill={color}
                opacity={0.2}
              />,
            ])}
        </Svg>
      </View>
    </View>
  );
}
