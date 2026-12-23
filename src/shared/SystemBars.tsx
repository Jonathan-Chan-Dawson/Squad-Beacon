import React from "react";
import { StatusBar } from "expo-status-bar";
import { useDesignTheme } from "@/src/theme";

// Native system bars use the platform sibling.
export function SystemBarsProvider({ children }: React.PropsWithChildren) {
  return <>{children}</>;
}
export function AppSystemBars() {
  const { appearance, colors } = useDesignTheme();
  return (
    <>
      <StatusBar style={appearance === "dark" ? "light" : "dark"} />
      <style>{`
        :root { scrollbar-color: ${colors.textSecondary} transparent; }
        * { scrollbar-width: thin; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-thumb { background: ${colors.textSecondary}; border-radius: 6px; }
        ::-webkit-scrollbar-track, ::-webkit-scrollbar-corner { background: transparent; }
      `}</style>
    </>
  );
}
export function ImmersiveStatusBar() {
  return null;
}
export function useImmersiveStatusBar(_hidden = false) {}
export function useSystemBars() {
  return { hidden: false };
}
