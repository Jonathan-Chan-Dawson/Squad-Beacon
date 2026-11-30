import React, { useState } from "react";
import { Image, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { Category } from "@/src/shared/types";
import { beaconPinImage, beaconPinImageSize, beaconPinPath } from "../beaconPinArtwork";

export function BeaconPinGlyph({
  category,
  icon,
  size,
  color,
}: {
  category: Category;
  icon?: string | null;
  size: number;
  color: string;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = beaconPinImage(icon);
  const showImage = !!image && failedImage !== image;
  const imageSize = beaconPinImageSize(size);
  return (
    <View pointerEvents="none" accessibilityElementsHidden style={{ width: imageSize, height: imageSize, alignItems: "center", justifyContent: "center" }}>
      {!showImage && <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
        <Path
          d={beaconPinPath(category, icon)}
          fill="none"
          stroke={color}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>}
      {showImage ? (
        <Image
          accessible={false}
          source={{ uri: image }}
          onError={() => setFailedImage(image)}
          style={{
            width: imageSize,
            height: imageSize,
            borderRadius: Math.round(imageSize * 0.24),
          }}
        />
      ) : null}
    </View>
  );
}
