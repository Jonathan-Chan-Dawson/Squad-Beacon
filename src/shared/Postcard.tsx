import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import { Defs, LinearGradient, Rect, Stop, Svg } from "react-native-svg";
import { useId } from "react";

const scenes = {
  sunset: require("../../assets/postcards/sunset.png"),
  park: require("../../assets/postcards/park.png"),
  twilight: require("../../assets/postcards/twilight.png"),
};

/** Decorative artwork only. The parent owns the shape, accessible label and action. */
export function Postcard({ scene, shade = true }: {
  scene: keyof typeof scenes;
  shade?: boolean;
}) {
  const id = "postcard" + useId().replace(/[^a-z0-9]/gi, "");
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image accessible={false} source={scenes[scene]} style={StyleSheet.absoluteFill} contentFit="cover" />
      {shade && (
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#09112B" stopOpacity={0.42} />
              <Stop offset="0.32" stopColor="#09112B" stopOpacity={0.06} />
              <Stop offset="0.68" stopColor="#09112B" stopOpacity={0.64} />
              <Stop offset="1" stopColor="#09112B" stopOpacity={0.95} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
}
