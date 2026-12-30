import React from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "@/src/shared/ui";
import { mapIdentityColors, planningMarkerArtwork, planningSignal } from "../markerIdentity";

export function PlanningPinFace({ kind, size, selected = false, deadlineSoon = false, frame }: {
  kind: keyof typeof planningMarkerArtwork;
  size: number;
  selected?: boolean;
  deadlineSoon?: boolean;
  frame?: string;
}) {
  const { colors } = useTheme();
  const art = planningMarkerArtwork[kind];
  const signal = planningSignal(kind);
  const glyph = Math.round(size * 0.59);
  return <View testID="map-planning-face" style={{
    width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: signal.ring,
    borderStyle: kind === "idea" ? "dashed" : "solid",
    backgroundColor: signal.fill, alignItems: "center", justifyContent: "center",
    shadowColor: frame ?? art.color, shadowOpacity: 0.28, shadowRadius: 4, elevation: 3,
  }}>
    {frame && <View pointerEvents="none" style={{ position: "absolute", inset: 2, borderRadius: size / 2, borderWidth: 1, borderColor: frame + "80" }} />}
    {selected && <View pointerEvents="none" style={{ position: "absolute", inset: -4, borderRadius: size / 2 + 4, borderWidth: 1.5, borderColor: mapIdentityColors.selection }} />}
    <Svg width={glyph} height={glyph} viewBox="0 0 24 24" aria-hidden={true}>
      <Path d={art.path} stroke={signal.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
    {deadlineSoon && <View pointerEvents="none" style={{ position: "absolute", top: -4, right: -4, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: art.color, alignItems: "center", justifyContent: "center" }}>
      <Svg width={7} height={7} viewBox="0 0 24 24" aria-hidden={true}>
        <Path d="M12 5v7l4 2" stroke={art.color} strokeWidth={2.8} strokeLinecap="round" fill="none" />
      </Svg>
    </View>}
  </View>;
}
