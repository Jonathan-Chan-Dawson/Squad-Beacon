import { RowChevron } from "@/src/shared/RowChevron";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { type LucideIcon } from "lucide-react-native";
import { useTheme } from "@/src/shared/ui";

export function SettingsGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text
        accessibilityRole="header"
        style={{
          color: colors.ink,
          fontSize: 15, lineHeight: 20,
          fontWeight: "700",
          paddingHorizontal: 2,
        }}
      >
        {title}
      </Text>
      <View
        style={{
          backgroundColor: colors.white,
          borderRadius: 15,
          overflow: "hidden",
        }}
      >
        {children}
      </View>
    </View>
  );
}

export function SettingsRow({
  title,
  detail,
  icon: Icon,
  onPress,
  trailing,
  danger = false,
  disabled = false,
  last = false,
}: {
  title: string;
  detail?: string;
  icon: LucideIcon;
  onPress?: () => void;
  trailing?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  last?: boolean;
}) {
  const { colors } = useTheme();
  const content = (
    <>
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 9,
          backgroundColor: danger ? `${colors.red}18` : colors.lime,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={17} color={danger ? colors.red : colors.green} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text
          style={{
            color: danger ? colors.red : colors.ink,
            fontSize: 14,
            fontWeight: "600",
          }}
        >
          {title}
        </Text>
        {detail ? (
          <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>{detail}</Text>
        ) : null}
      </View>
      {trailing ??
        (onPress ? (
          <RowChevron color={danger ? colors.red : colors.muted} />
        ) : null)}
    </>
  );
  const style = {
    minHeight: detail ? 54 : 48,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
    borderBottomColor: colors.line,
    borderBottomWidth: last ? 0 : 0.5,
  };
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        style,
        { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  );
}
