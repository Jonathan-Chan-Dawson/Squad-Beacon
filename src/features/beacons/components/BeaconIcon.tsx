import React from "react";
import { Text, View } from "react-native";
import { BeaconPinGlyph } from "@/src/features/maps/components/BeaconPinGlyph";
import { beaconPinImage, beaconPinSymbol } from "@/src/features/maps/beaconPinArtwork";
import { Radio } from "lucide-react-native";
import { useDesignTheme } from "@/src/shared/design-system";
import { resolveBeaconIcon } from "../beaconIcon";

export function BeaconIcon({
  mapIcon,
  emoji,
  category,
  size = 32,
  inline = false,
}: {
  mapIcon?: string | null;
  emoji?: string | null;
  category?: string | null;
  size?: number;
  inline?: boolean;
}) {
  const { colors, tokens } = useDesignTheme();
  const artwork = beaconPinSymbol(mapIcon) ?? beaconPinImage(mapIcon);
  const icon = resolveBeaconIcon(artwork ? null : emoji, category);
  return (
    <View
      testID={`beacon-icon-${artwork ? "custom" : icon.kind}`}
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        icon.kind === "category" ? `${icon.category} Beacon` : "Beacon"
      }
      style={{
        width: size,
        height: size,
        borderRadius: inline ? 0 : size / 2,
        borderWidth: inline || size < 24 ? 0 : 1.5,
        borderColor: icon.kind === "category" ? tokens.categories[icon.category].color : colors.accent,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: inline
          ? "transparent"
          : icon.kind === "category" ? tokens.categories[icon.category].tint : tokens.availability.available.tint,
      }}
    >
      {artwork || icon.kind === "category" ? (
        <BeaconPinGlyph category={icon.kind === "category" ? icon.category : "Other"} icon={artwork}
          size={Math.round(size * (inline ? 0.85 : 0.64))} color={colors.textPrimary} />
      ) : icon.kind === "emoji" ? (
        <Text
          style={{
            fontSize: inline ? size : size * 0.58,
            lineHeight: inline ? size + 2 : size * 0.8,
          }}
        >
          {icon.emoji}
        </Text>
      ) : (
        <Radio
          size={inline ? size * 0.85 : size * 0.56}
          color={colors.accent}
        />
      )}
    </View>
  );
}
