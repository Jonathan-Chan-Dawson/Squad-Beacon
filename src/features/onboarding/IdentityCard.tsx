import { memo, type ReactNode } from "react";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

// Keep the ornament static while the user edits their name.
const Signal = memo(function Signal() {
  return (
    <View pointerEvents="none" aria-hidden style={{ position: "absolute", right: -16, top: -36 }}>
      <Svg width={180} height={180} viewBox="0 0 180 180" fill="none">
        {[25, 45, 65, 85].map((radius, i) => (
          <Circle key={radius} cx={104} cy={90} r={radius}
            fill="#7197FF" fillOpacity={0.05} stroke="#A4B5FE" strokeOpacity={0.32 - i * 0.05} />
        ))}
        <Path d="M33 44L86 49L104 90L142 106L167 70" stroke="#95B7FF" strokeOpacity={0.32} />
        <Circle cx={86} cy={49} r={3} fill="#C8B8FF" />
        <Circle cx={142} cy={106} r={3} fill="#FCB5CA" />
        <Circle cx={104} cy={90} r={9} fill="#7DF6D5" fillOpacity={0.18} />
        <Circle cx={104} cy={90} r={4} fill="#9BF1D9" />
      </Svg>
    </View>
  );
});

export function IdentityCard({ children }: { children: ReactNode }) {
  return (
    <View style={{ borderRadius: 19, overflow: "hidden", minHeight: 108, backgroundColor: "#192146",
      justifyContent: "center", paddingHorizontal: 16, paddingRight: 52, paddingVertical: 14 }}>
      <Signal />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {children}
      </View>
    </View>
  );
}
