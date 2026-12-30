import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Check, ShoppingBag } from "lucide-react-native";
import { useDesignTheme } from "@/src/shared/design-system";
import { Button, Chips, useTheme } from "@/src/shared/ui";
import type { BeaconControlValues } from "../controls";
import { DECORATION_ACCENTS, DECORATION_EMOJIS } from "../controls";
import type { Category } from "@/src/shared/types";
import { BeaconIcon } from "./BeaconIcon";
import {
  accentCategories,
  BeaconCardArtwork,
  beaconArtworkStyles,
  type BeaconArtworkStyle,
} from "./BeaconCardArtwork";

/** Keep swatches in sync with the actual card renderer across all palettes. */
export function AccentChoices({
  value, onChange, allowDefault = false,
}: {
  value: BeaconControlValues["decoration_accent"];
  onChange: (accent: BeaconControlValues["decoration_accent"]) => void;
  allowDefault?: boolean;
}) {
  const { colors, categories } = useDesignTheme();
  const choices = allowDefault ? [null, ...DECORATION_ACCENTS] : DECORATION_ACCENTS;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
      {choices.map((accent) => {
        const label = accent ?? "Default";
        const selected = accent === value;
        const tone = !accent || accent === "neutral" ? colors.textSecondary : categories[accentCategories[accent]].color;
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={allowDefault ? "Beacon accent: " + label : label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onChange(accent)}
            style={({ pressed }) => ({
              flexGrow: 1, minWidth: 44, minHeight: 54, alignItems: "center", justifyContent: "center",
              padding: 2, gap: 5, borderRadius: 12,
              backgroundColor: selected || pressed ? colors.surfaceSelected : "transparent",
            })}
          >
            <View style={{
              width: 22, height: 22, borderRadius: 11, backgroundColor: accent ? tone : colors.surface,
              borderWidth: 1, borderColor: tone, alignItems: "center", justifyContent: "center",
            }}>
              {selected && <Check size={15} strokeWidth={3} color={accent ? colors.bg : colors.accent} />}
            </View>
            <Text style={{ color: selected ? colors.textPrimary : colors.textSecondary, fontSize: 12, fontWeight: selected ? "600" : "400" }}>
              {label[0].toUpperCase() + label.slice(1)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function CardAppearancePreview({
  category,
  value,
  mapIcon,
  background,
  onBackgroundChange,
}: {
  category: Category;
  value: BeaconControlValues;
  mapIcon?: string | null;
  background?: BeaconArtworkStyle;
  onBackgroundChange?: (background: BeaconArtworkStyle) => void;
}) {
  const { styles, colors } = useTheme();
  const [localBackground, setLocalBackground] =
    useState<BeaconArtworkStyle>("Constellation");
  const variant = background ?? localBackground;
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>Card background · Preview only</Text>
      <View style={[styles.row, { borderRadius: 16, backgroundColor: colors.surface, padding: 12 }]}>
        <BeaconCardArtwork
          category={category}
          accent={value.decoration_accent}
          variant={variant}
          radius={16}
        />
        <BeaconIcon
          category={category}
          mapIcon={mapIcon}
          emoji={value.decoration_emoji}
          size={38}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.label}>{category}</Text>
          <Text style={[styles.body, { fontWeight: "600" }]}>Beacon card preview</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
        {beaconArtworkStyles.map((style) => (
          <Pressable
            key={style}
            accessibilityRole="button"
            accessibilityLabel={"Card background: " + style}
            accessibilityState={{ selected: style === variant }}
            aria-selected={style === variant}
            onPress={() => (onBackgroundChange ?? setLocalBackground)(style)}
            style={({ pressed }) => ({
              flexBasis: "30%", minWidth: 84, flexGrow: 1, minHeight: 44, borderRadius: 11,
              backgroundColor: style === variant || pressed ? colors.surfaceSelected : colors.surface,
              alignItems: "center", justifyContent: "center", padding: 4,
            })}
          >
            <Text style={{ color: style === variant ? colors.accent : colors.ink, fontSize: 12, fontWeight: style === variant ? "700" : "500" }}>
              {style}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function CreationAppearance({
  category,
  value,
  onChange,
  mapIcon,
  background,
  onBackgroundChange,
  iconEditor,
  onOpenShop,
}: {
  category: Category;
  value: BeaconControlValues;
  onChange: (value: BeaconControlValues) => void;
  mapIcon?: string | null;
  background?: BeaconArtworkStyle;
  onBackgroundChange?: (background: BeaconArtworkStyle) => void;
  iconEditor?: React.ReactNode;
  onOpenShop: () => void;
}) {
  const { styles, colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {iconEditor ?? (
        <>
          <Text style={styles.label}>Activity icon</Text>
          <Button
            compact
            secondary
            title="Use default icon"
            onPress={() => onChange({ ...value, decoration_emoji: null })}
          />
          <Chips
            options={[...DECORATION_EMOJIS]}
            value={mapIcon ? "" : value.decoration_emoji ?? ""}
            onChange={(emoji) =>
              onChange({
                ...value,
                decoration_emoji: emoji as BeaconControlValues["decoration_emoji"],
              })
            }
          />
        </>
      )}
      <Text style={styles.label}>Accent</Text>
      <AccentChoices
        value={value.decoration_accent ?? "neutral"}
        onChange={(decoration_accent) => onChange({ ...value, decoration_accent })}
      />
      <CardAppearancePreview
        category={category}
        value={value}
        mapIcon={mapIcon}
        background={background}
        onBackgroundChange={onBackgroundChange}
      />
      <Button
        compact
        secondary
        icon={<ShoppingBag size={17} color={colors.accent} />}
        title="Shop Beacon looks"
        onPress={onOpenShop}
      />
    </View>
  );
}
