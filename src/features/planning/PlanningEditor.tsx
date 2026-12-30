import React from "react";
import { Text, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { ActionRow } from "@/src/shared/ContextMenu";
import { Sheet, useTheme } from "@/src/shared/ui";
export function PlanningEditor({
  inline,
  title,
  visible,
  onClose,
  children,
}: React.ComponentProps<typeof Sheet> & { inline: boolean }) {
  const { styles, colors } = useTheme();
  if (!inline)
    return (
      <Sheet title={title} visible={visible} onClose={onClose}>
        {children}
      </Sheet>
    );
  if (!visible) return null;
  return (
    <View style={{ gap: 10 }}>
      <ActionRow label="Back to decision" icon={<ArrowLeft size={17} color={colors.muted} />} onPress={onClose} />
      <Text accessibilityRole="header" style={[styles.h2, { letterSpacing: -0.4 }]}>{title}</Text>
      {children}
    </View>
  );
}
