import React from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import {
  PrimaryButton,
  SecondaryButton,
  useDesignTheme,
} from "@/src/shared/design-system";

/** One short row for changing the visible subset without navigating away. */
export function ActivityViewSwitch({
  label, options, value, onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors, tokens } = useDesignTheme();
  return (
    <View accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
      {options.map(option => {
        const selected = option === value;
        return (
          <Pressable key={option} accessibilityRole="button" accessibilityLabel={option}
            accessibilityState={{ selected }} aria-pressed={selected}
            onPress={() => onChange(option)}
            style={{ minHeight: 44, minWidth: 44, justifyContent: "center" }}>
            <Text style={{ ...tokens.type.secondary, fontWeight: "600", textAlign: "center",
              paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9, overflow: "hidden",
              color: selected ? colors.accent : colors.textSecondary,
              backgroundColor: selected ? colors.surfaceRaised : "transparent" }}>
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Standard app buttons; wrap naturally instead of compressing their size. */
export function ActivityActionBar({
  items,
  toolbar = false,
}: {
  toolbar?: boolean;
  items: {
    label: string;
    accessibilityLabel?: string;
    icon: LucideIcon;
    primary?: boolean;
    selected?: boolean;
    onPress: () => void;
  }[];
}) {
  const { colors, tokens } = useDesignTheme();
  const { width, fontScale } = useWindowDimensions();
  const showIcons = items.length < 3 || width / fontScale >= 380;
  return (
    <View
      style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: toolbar ? 8 : tokens.space.xs }}
    >
      {items.map(
        ({
          label,
          accessibilityLabel,
          icon: Icon,
          primary,
          selected,
          onPress,
        }) => {
          if (toolbar && !primary) {
            const color = selected ? colors.accent : colors.textPrimary;
            return (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={accessibilityLabel ?? label}
                accessibilityState={{ selected }}
                aria-pressed={selected}
                onPress={onPress}
                style={({ pressed }) => ({
                  flexDirection: "row", alignItems: "center", justifyContent: "center",
                  gap: 5, minHeight: 44, paddingHorizontal: 4, flexGrow: 1,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                {showIcons && <Icon size={16} color={colors.accent} />}
                <Text style={{ ...tokens.type.secondary, color, fontWeight: "600",
                  textDecorationLine: selected ? "underline" : "none" }}>{label}</Text>
              </Pressable>
            );
          }
          const Component = primary ? PrimaryButton : SecondaryButton;
          return (
            <Component
              key={label}
              compact
              title={label}
              accessibilityLabel={accessibilityLabel ?? label}
              accessibilityState={{ selected }}
              aria-pressed={selected}
              icon={
                <Icon
                  size={tokens.iconSize.sm}
                  color={primary ? colors.onAccent : colors.accent}
                />
              }
              onPress={onPress}
              style={
                selected
                  ? {
                      borderColor: colors.accent,
                      backgroundColor: colors.surfaceSelected,
                    }
                  : toolbar ? { flexGrow: 1 } : undefined
              }
            />
          );
        },
      )}
    </View>
  );
}
