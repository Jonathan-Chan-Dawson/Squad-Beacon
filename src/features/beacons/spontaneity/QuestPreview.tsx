import { Clock3 } from "lucide-react-native";
import { Text, View } from "react-native";
import { useTheme } from "@/src/shared/ui";
import { formatDurationLabel } from "../createTiming";
import type { SideQuest } from "./quests";

export function QuestPreview({
  quest,
  title = quest.title,
  description = quest.description,
  compact = false,
}: {
  quest: SideQuest;
  title?: string;
  description?: string;
  compact?: boolean;
}) {
  const { semanticColors: colors, styles, tokens } = useTheme();
  const labels =
    quest.id === "detour"
      ? ["Detour", quest.category]
      : compact
        ? [quest.category]
        : [...new Set([quest.vibe, quest.activity])];
  return (
    <View style={{ gap: tokens.space.sm }} accessibilityLiveRegion="polite">
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.space.sm,
        }}
      >
        <View
          accessible={false}
          style={{
            width: compact ? 42 : 54,
            height: compact ? 42 : 54,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: compact ? 14 : 18,
            borderStyle: "dashed",
            borderWidth: 2,
            borderColor: tokens.categories[quest.category].color,
            backgroundColor: tokens.categories[quest.category].tint,
            transform: [{ rotate: "-5deg" }],
          }}
        >
          <Text
            aria-hidden
            maxFontSizeMultiplier={1}
            style={{ fontSize: compact ? 22 : 28 }}
          >
            {quest.icon}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.muted, tokens.type.compact]}>
            {labels.join(" · ")}
          </Text>
          <Text
            testID="side-quest-title"
            accessibilityRole="header"
            style={compact ? styles.h2 : [styles.h2, tokens.type.title]}
          >
            {title}
          </Text>
        </View>
      </View>
      {!!description && (
        <Text style={[styles.body, { color: colors.textSecondary }]}>
          {description}
        </Text>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Clock3 size={16} color={colors.textSecondary} />
        <Text style={styles.muted}>{formatDurationLabel(quest.minutes)}</Text>
      </View>
    </View>
  );
}
