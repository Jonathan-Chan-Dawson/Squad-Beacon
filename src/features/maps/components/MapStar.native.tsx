import React, { useId } from "react";
import { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { STELLAR_OUTLINE, type MapStarStops } from "../clusterBloom";

export function MapStar({ stops, stroke }: { stops: MapStarStops; stroke?: string }) {
  const id = `map-star-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="18%" y1="0%" x2="85%" y2="100%">
          {stops.map(([offset, color]) => <Stop key={offset} offset={offset} stopColor={color} />)}
        </LinearGradient>
      </Defs>
      <Path d={STELLAR_OUTLINE} fill={`url(#${id})`} stroke={stroke} strokeWidth={stroke ? 3 : undefined} strokeLinejoin="round" />
    </>
  );
}
