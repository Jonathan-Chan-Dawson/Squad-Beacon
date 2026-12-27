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
    <GlassBar style={{
      marginHorizontal: 8, marginVertical: 4, borderRadius: 20,
      boxShadow: "0 2px 9px rgba(0,0,0,0.09)",
    }}>
      <View
        testID={testID}
        style={{
          width: "100%",
          maxWidth: tokens.layout.contentMaxWidth,
          alignSelf: "center",
          minHeight: 52,
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.space.sm,
          paddingHorizontal: tokens.layout.screenGutter - 8,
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
