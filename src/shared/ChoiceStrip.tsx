import React from "react";
import { Pressable, Text, View } from "react-native";
import { uiHaptics, useTheme } from "./ui";

type Choice = {
  label: string;
  accessibilityLabel?: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/** Compact presets. Allow longer labels to wrap without shrinking touch targets. */
export function ChoiceStrip({
  label,
  choices,
  buttons = false,
  compact = false,
}: {
  label: string;
  choices: Choice[];
  buttons?: boolean;
  compact?: boolean;
}) {
  const { semanticColors: colors } = useTheme();
  return (
    <View
      accessibilityLabel={label}
      accessibilityRole={buttons ? undefined : "radiogroup"}
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        maxWidth: "100%",
        paddingHorizontal: 2,
        backgroundColor: colors.surface,
        borderRadius: 11,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {choices.map(
        ({ label: text, selected, disabled, onPress, accessibilityLabel }) => (
          <Pressable
            key={text}
            accessibilityRole={buttons ? "button" : "radio"}
            accessibilityLabel={accessibilityLabel ?? text}
            accessibilityState={
              buttons ? { selected, disabled } : { checked: selected, disabled }
            }
            aria-selected={buttons ? selected : undefined}
            aria-checked={buttons ? undefined : selected}
            disabled={disabled}
            onPress={() => {
              if (!selected) void uiHaptics.light();
              onPress();
            }}
            style={({ pressed }) => ({
              minHeight: 44,
              minWidth: compact ? 76 : 44,
              flexGrow: 1,
              justifyContent: "center",
              paddingVertical: 3,
              opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
            })}
          >
            <View
              style={{
                justifyContent: "center",
                alignItems: "center",
                paddingHorizontal: 4,
                paddingVertical: 6,
                flexGrow: 1,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: selected ? colors.accent : "transparent",
                backgroundColor: selected
                  ? colors.surfaceSelected
                  : "transparent",
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  lineHeight: 18,
                  fontWeight: selected ? "700" : "500",
                  color: selected ? colors.accent : colors.textSecondary,
                }}
              >
                {text}
              </Text>
            </View>
          </Pressable>
        ),
      )}
    </View>
  );
}
