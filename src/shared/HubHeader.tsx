import { Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { CalendarDays } from "lucide-react-native";
import { Path, Svg } from "react-native-svg";
import { PremiumHeaderButton } from "@/src/features/profile/components/PremiumEntry";
import { useDesignTheme } from "./design-system";
import { IconButton, InboxButton } from "./ui";

export function HubHeader({ title, showActions, testID }: {
  title: "Beacons" | "Squads";
  showActions: boolean;
  testID: string;
}) {
  const { colors, tokens } = useDesignTheme();
  const { width, fontScale } = useWindowDimensions();
  return (
    <View style={{ marginHorizontal: 8, marginVertical: 4 }}>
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
        {title === "Beacons" && width >= 350 * fontScale && (
          <Svg width={25} height={25} viewBox="0 0 26 26" aria-hidden>
            <Path d="M5 5Q-1 13 5 21M21 5Q27 13 21 21" stroke={colors.secondary} strokeWidth={2} strokeLinecap="round" fill="none"/>
            <Path d="M13 4Q14 12 21 13Q14 14 13 22Q12 14 5 13Q12 12 13 4" fill={colors.accent}/>
          </Svg>
        )}
        <Text accessibilityRole="header" style={{ flex: 1, color: colors.textPrimary, ...tokens.type.title, fontWeight: "700", letterSpacing: -0.6 }}>
          {title}
        </Text>
        {showActions ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space.xs }}>
            <PremiumHeaderButton compact={width < 480 * fontScale} />
            <IconButton label="Open calendar" onPress={() => router.push("/calendar")}>
              <CalendarDays size={tokens.iconSize.md} color={colors.textPrimary} />
            </IconButton>
            <InboxButton showLabel={width >= 540 * fontScale} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
