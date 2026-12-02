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
  const { styles, colors } = useTheme();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const kind = preview ?? loginPreviewKind(destination, params);
  const card = kind ? loginPreviews[kind] : undefined;
  const cardKey = `${destination}:${kind ?? detail}`;
  const Icon = card?.icon ?? LockKeyhole;
  const social = kind === "chats" || kind === "friends" || kind === "communities" || kind === "profile" || kind === "interests";
  const accent = social ? colors.secondary : colors.primary;
  const accentSurface = social ? colors.secondaryContainer : colors.primaryContainer;
  const example = card && "example" in card ? card.example : undefined;
  const login = () => openGuestEntry(destination, undefined, undefined, params, resumeCurrentPage);
  if (dismissed === cardKey) {
    return <Button title="Sign in to continue" onPress={login} secondary compact />;
  }
  return (
    <View testID="login-to-use-card" style={[styles.card, { gap: 12, padding: 14 }]}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <View style={{ width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: accentSurface }}>
          <Icon size={19} color={accent} aria-hidden />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text accessibilityRole="header" style={[styles.body, { fontWeight: "700" }]}>{card?.title ?? "Continue with your account"}</Text>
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
        <View testID="guest-feature-preview" style={{ gap: 4, padding: 10, borderRadius: 10, backgroundColor: accentSurface + "55" }}>
          <Text style={styles.muted}>Example</Text>
          <Text style={[styles.body, { fontWeight: "600" }]}>{example[0]}</Text>
          <Text style={styles.muted}>{example[1]}</Text>
        </View>
      )}
      <Button title="Sign in to continue" onPress={login} secondary compact icon={<ArrowUpRight size={15} color={colors.primary} aria-hidden />} />
    </View>
  );
}
