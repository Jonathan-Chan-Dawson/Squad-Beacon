import { Dices, RotateCw } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button, useTheme } from "@/src/shared/ui";
import { BeaconCardArtwork } from "../components/BeaconCardArtwork";
import { QuestPreview } from "./QuestPreview";
import { questBeaconFields, rollQuest, sideQuests, type SideQuest } from "./quests";

export function QuickQuest({
  replacesText, onApply,
}: {
  replacesText: boolean;
  onApply: (fields: ReturnType<typeof questBeaconFields>) => void;
}) {
  const { semanticColors: colors, styles, tokens } = useTheme();
  const [quest, setQuest] = useState<SideQuest>();
  const [recent, setRecent] = useState<string[]>([]);

  function roll() {
    const next = rollQuest(sideQuests, recent);
    if (!next) return;
    setRecent([next.id, ...recent].slice(0, 5));
    setQuest(next);
  }

  if (!quest) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel="Surprise me" onPress={roll}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, minHeight: 44, opacity: pressed ? 0.65 : 1 })}>
        <View style={{ padding: 5, borderRadius: 8, backgroundColor: colors.surfaceSelected }}>
          <Dices size={16} color={colors.accent} />
        </View>
        <Text style={{ color: colors.accent, fontSize: 13, fontWeight: "600" }}>Surprise me</Text>
      </Pressable>
    );
  }
  return (
    <View testID="quick-quest-preview" style={{
      width: "100%", gap: tokens.space.sm, padding: tokens.space.md, borderRadius: tokens.radius.md,
      backgroundColor: colors.surfaceRaised, borderColor: colors.border, borderWidth: 1,
    }}>
      <BeaconCardArtwork category={quest.category} integrated quiet radius={tokens.radius.md} />
      <QuestPreview quest={quest} compact />
      {replacesText && <Text style={styles.label}>Applying this idea replaces the title and description in your draft.</Text>}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space.xs }}>
        <Button title="Use this idea" compact onPress={() => {
          onApply(questBeaconFields(quest));
          setQuest(undefined);
        }} />
        <Button title="Try another" compact secondary onPress={roll}
          icon={<RotateCw size={15} color={colors.accent} />} />
        <Button title="Cancel" compact secondary onPress={() => setQuest(undefined)} />
      </View>
    </View>
  );
}
