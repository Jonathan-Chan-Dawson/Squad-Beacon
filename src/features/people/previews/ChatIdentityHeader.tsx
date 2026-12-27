import { RowChevron } from "@/src/shared/RowChevron";
import React, { type ReactNode } from "react";
import { Keyboard, Text, View } from "react-native";
import { MotionPressable } from "@/src/shared/MotionPressable";
import { useTheme } from "@/src/shared/ui";
import { GlassBar } from "@/src/shared/NavigationGlass";

export function ChatHeaderBar({ children }: React.PropsWithChildren) {
  return (
    <GlassBar style={{
      flexDirection: "row", alignItems: "center", gap: 4,
      marginHorizontal: -8, paddingHorizontal: 8, minHeight: 52, borderRadius: 20,
      boxShadow: "0 2px 9px rgba(0,0,0,0.09)",
    }}>
      {children}
    </GlassBar>
  );
}

export function ChatIdentityHeader({
  name,
  subtitle,
  avatar,
  onPress,
  accessibilityLabel,
}: {
  name: string;
  subtitle?: string;
  avatar: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Opens the full profile"
      onPress={() => {
        Keyboard.dismiss();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        paddingHorizontal: 3,
        borderRadius: 16,
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <View
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: 42,
          height: 42,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {avatar}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text
          numberOfLines={2}
          style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}
        >
          {name}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <RowChevron color={colors.muted} />
    </MotionPressable>
  );
}
