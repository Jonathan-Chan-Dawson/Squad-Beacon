import React, { useEffect, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { useReducedMotion } from "@/src/shared/design-system";
import { useTheme } from "@/src/shared/ui";
import { ChevronDown } from "lucide-react-native";
export function CreationDisclosure({
  title,
  summary,
  open,
  onToggle,
  children,
  icon,
}: {
  icon?: React.ReactNode;
  title: string;
  summary?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const { styles, colors, semanticColors } = useTheme();
  const reducedMotion = useReducedMotion();
  const [rotation] = useState(() => new Animated.Value(open ? 1 : 0));
  useEffect(() => {
    Animated.timing(rotation, {
      toValue: open ? 1 : 0,
      duration: reducedMotion ? 0 : 170,
      useNativeDriver: true,
    }).start();
    return () => rotation.stopAnimation();
  }, [open, reducedMotion, rotation]);
  return (
    <View
      style={{
        borderRadius: 10,
        backgroundColor: open ? semanticColors.surfaceRaised : undefined,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={summary}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={onToggle}
        style={({ pressed }) => ({
          minHeight: summary ? 56 : 48,
          paddingHorizontal: open ? 9 : 2,
          paddingVertical: 7,
          borderRadius: 10,
          borderBottomLeftRadius: open ? 0 : 10,
          borderBottomRightRadius: open ? 0 : 10,
          backgroundColor: open || pressed ? semanticColors.surfaceSelected : undefined,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        })}
      >
        {icon}
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={[styles.body, { fontWeight: "600", fontSize: 14 }]}>{title}</Text>
          {summary ? <Text style={[styles.muted, { fontSize: 13 }]}>{summary}</Text> : null}
        </View>
        <Animated.View
          accessible={false}
          style={[
            {
              width: 17,
              alignItems: "center",
              justifyContent: "center",
              transform: [
                {
                  rotate: rotation.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", "180deg"],
                  }),
                },
              ],
            },
          ]}
        >
          <ChevronDown size={18} strokeWidth={2} color={open ? semanticColors.accent : colors.muted} />
        </Animated.View>
      </Pressable>
      {open ? (
        <View
          style={{
            gap: 8,
            marginHorizontal: 12,
            paddingVertical: 10,
          }}
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}
