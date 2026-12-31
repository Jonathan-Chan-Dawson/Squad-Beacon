import React, { useMemo } from "react";
import { Stack } from "expo-router";
import { Platform } from "react-native";
import { useReducedMotion } from "./design-system";
export function AppNavigation({
  renderScreen,
}: {
  renderScreen?: (name: string, children: React.ReactNode) => React.ReactNode;
}) {
  const reducedMotion = useReducedMotion();
  const screenLayout = useMemo<
    React.ComponentProps<typeof Stack>["screenLayout"]
  >(
    () =>
      renderScreen
        ? ({ route, children }) => <>{renderScreen(route.name, children)}</>
        : undefined,
    [renderScreen],
  );
  return (
    <Stack screenOptions={{
      headerShown: false,
      animation: reducedMotion ? "none" : Platform.OS === "android" ? "fade_from_bottom" : "default",
    }} screenLayout={screenLayout}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="beacon-shop" dangerouslySingular />
      <Stack.Screen name="create" options={{ presentation: "modal" }} />
      <Stack.Screen
        name="profile/edit"
        options={{ presentation: "fullScreenModal" }}
      />
    </Stack>
  );
}
