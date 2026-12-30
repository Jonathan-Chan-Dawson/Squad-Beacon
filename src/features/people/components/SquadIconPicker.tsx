import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { Squad, SquadIconKey } from "@/src/shared/types";
import { Action, useTheme } from "@/src/shared/ui";
import { CommunityAvatar } from "./CommunityAvatar";
import { CommunityCover } from "./CommunityCard";
import { squadIconChoices, squadIconKey } from "../squadIcons";

export function SquadIconPicker({
  squad,
  onSave,
}: {
  squad: Squad;
  onSave: (icon: SquadIconKey) => Promise<unknown>;
}) {
  const { styles, colors } = useTheme();
  const saved = squadIconKey(squad.icon_key);
  const [choice, setChoice] = useState(saved);
  return (
    <View style={{ gap: 12 }}>
      <CommunityCover type="squad" name={squad.name} iconKey={choice}>
        <Text style={styles.muted}>Squad icon preview</Text>
      </CommunityCover>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {squadIconChoices.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={`Choose ${item.label} Squad icon`}
            accessibilityState={{ selected: choice === item.key }}
            aria-selected={choice === item.key}
            onPress={() => setChoice(item.key)}
            style={{
              width: "23%",
              flexGrow: 1,
              minHeight: 74,
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              padding: 3,
              borderRadius: 14,
              borderWidth: 1.5,
              borderColor: choice === item.key ? colors.green : "transparent",
              backgroundColor: choice === item.key ? colors.lime : colors.white,
            }}
          >
            <CommunityAvatar iconKey={item.key} size={36} />
            <Text style={[styles.label, { textAlign: "center" }]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <Action
        compact
        title="Save Squad icon"
        disabled={choice === saved}
        run={() => onSave(choice)}
      />
    </View>
  );
}
