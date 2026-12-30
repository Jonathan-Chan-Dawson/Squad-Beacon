import { Postcard } from "@/src/shared/Postcard";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { ArrowUpRight, LockKeyhole, X } from "lucide-react-native";
import { Button, IconButton, useTheme } from "@/src/shared/ui";
import { openGuestEntry } from "./guestEntry";
import { loginPreviewKind, loginPreviews, type LoginPreviewKind } from "./loginPreview";

export function LoginToUse({
  destination,
  params,
  detail,
  preview,
  dismissible = true,
  resumeCurrentPage = false,
}: {
  destination: string;
  params?: Record<string, string>;
  detail: string;
  preview?: LoginPreviewKind;
  dismissible?: boolean;
  resumeCurrentPage?: boolean;
}) {
  const { styles, colors, semanticColors } = useTheme();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const kind = preview ?? loginPreviewKind(destination, params);
  const card = kind ? loginPreviews[kind] : undefined;
  const cardKey = `${destination}:${kind ?? detail}`;
  const Icon = card?.icon ?? LockKeyhole;
  const social = kind === "chats" || kind === "friends" || kind === "communities" || kind === "profile" || kind === "interests";

  const example = card && "example" in card ? card.example : undefined;
  const login = () => openGuestEntry(destination, undefined, undefined, params, resumeCurrentPage);
  if (dismissed === cardKey) {
    return <Button title="Sign in to continue" onPress={login} secondary compact />;
  }
  return (
    <View testID="login-to-use-card" style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text accessibilityRole="header" style={styles.h2}>{card?.title ?? "Continue with your account"}</Text>
          <Text style={styles.muted}>{card?.detail ?? detail}</Text>
        </View>
        {dismissible && (
          <IconButton
            label="Dismiss login card"
            onPress={() => setDismissed(cardKey)}
          >
            <X size={16} color={colors.muted} />
          </IconButton>
        )}
      </View>
      {example && (
        <View testID="guest-feature-preview" style={{ backgroundColor: "#1C2448", minHeight: 135, borderRadius: 18,
          justifyContent: "flex-end", padding: 14, gap: 3, overflow: "hidden" }}>
          <Postcard scene={social ? "park" : "twilight"} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Icon size={15} color="#A4F7E0" aria-hidden />
            <Text style={{ fontSize: 13, color: "#A4F7E0", fontWeight: "600" }}>Example</Text>
          </View>
          <Text style={{ color: "#FFFFFF", fontSize: 18, fontWeight: "700" }}>{example[0]}</Text>
          <Text style={{ color: "#E6ECFF", lineHeight: 19 }}>{example[1]}</Text>
        </View>
      )}
      <Button title="Sign in to continue" onPress={login} compact icon={<ArrowUpRight size={16} color={semanticColors.onAccent} aria-hidden />} />
    </View>
  );
}
