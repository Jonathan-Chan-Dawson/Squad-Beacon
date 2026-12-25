import React from "react";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

/** Decorative signal guide. All meaning stays in the adjacent text. */
export function SignalScout({ size = 84 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" aria-hidden pointerEvents="none">
      <Circle cx="60" cy="62" r="55" fill="#8582FF" opacity={0.16} />
      <Circle cx="60" cy="62" r="46" fill="#8582FF" opacity={0.22} />
      <G rotation="-10" origin="60,60">
        <Path d="M60 38V22M20 69l-9 9M98 68l11-15" stroke="#8582FF" strokeWidth={9} strokeLinecap="round" />
        <Path d="M44 28Q36 19 44 10M76 28Q84 19 76 10" stroke="#928EFF" strokeWidth={4} strokeLinecap="round" fill="none" />
        <Circle cx="60" cy="18" r="8" fill="#47E2C3" stroke="#252654" strokeWidth={3} />
        <Rect x="30" y="58" width="60" height="47" rx="22" fill="#827BFF" stroke="#252654" strokeWidth={4} />
        <Rect x="18" y="33" width="84" height="55" rx="24" fill="#F4F5FF" stroke="#252654" strokeWidth={4} />
        <Rect x="25" y="40" width="70" height="40" rx="18" fill="#202148" />
        <Path d="M42 54v9M78 54v9M55 66q5 6 10 0" stroke="#77FFDB" strokeWidth={5} strokeLinecap="round" fill="none" />
        <Circle cx="60" cy="96" r="4" fill="#77FFDB" />
      </G>
      <Path d="M99 9l3 9 9 3-9 3-3 9-3-9-9-3 9-3ZM14 85l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#FFB94D" />
    </Svg>
  );
}
