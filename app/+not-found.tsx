import { router, Stack } from "expo-router";
import { RadioTower } from "lucide-react-native";
import { Text, View } from "react-native";
import { Button } from "@/src/shared/ui";
import { useDesignTheme } from "@/src/theme";

export default function NotFoundScreen() {
  const { colors } = useDesignTheme();
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: colors.surface }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ width: "100%", maxWidth: 360, gap: 16 }}>
        <RadioTower color={colors.accent} size={36} />
        <Text accessibilityRole="header" style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 24 }}>
          Page unavailable
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 16, lineHeight: 23 }}>
          Check the link or explore other plans nearby.
        </Text>
        <Button title="Go to Beacons" onPress={() => router.replace("/activities")} />
      </View>
    </View>
  );
}
