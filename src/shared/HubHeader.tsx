import { Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { CalendarDays } from "lucide-react-native";
import { PremiumHeaderButton } from "@/src/features/profile/components/PremiumEntry";
import { GlassBar, useDesignTheme } from "./design-system";
import { IconButton, InboxButton } from "./ui";

export function HubHeader({ title, showActions, testID }: {
  title: "Beacons" | "Squads";
  showActions: boolean;
  testID: string;
}) {
  const { colors, tokens } = useDesignTheme();
  const { width, fontScale } = useWindowDimensions();
  return (
    <GlassBar style={{ borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <View
        testID={testID}
        style={{
          width: "100%",
          maxWidth: tokens.layout.contentMaxWidth,
          alignSelf: "center",
          minHeight: 56,
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.space.sm,
          paddingHorizontal: tokens.layout.screenGutter,
        }}
      >
        <Text accessibilityRole="header" style={{ flex: 1, color: colors.textPrimary, ...tokens.type.title }}>
          {title}
        </Text>
        {showActions ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space.xs }}>
            <PremiumHeaderButton compact={width < 380 * fontScale} />
            <IconButton label="Open calendar" onPress={() => router.push("/calendar")}>
              <CalendarDays size={tokens.iconSize.md} color={colors.textPrimary} />
            </IconButton>
            <InboxButton showLabel={width >= 410 * fontScale} />
          </View>
        ) : null}
      </View>
    </GlassBar>
  );
}
