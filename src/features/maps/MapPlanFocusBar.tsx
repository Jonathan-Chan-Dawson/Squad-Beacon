import React from "react";
import { Text, View } from "react-native";
import { BookOpen, Dices, Maximize, Route, Vote, X } from "lucide-react-native";
import { IconButton } from "@/src/shared/ui";
import { useDesignTheme } from "@/src/theme";

export function MapPlanFocusBar({ title, stopCount, onFit, onOpen, onExit, decisionKind, openControl }: {
  title: string;
  stopCount: number;
  onFit: () => void;
  onOpen?: () => void;
  onExit: () => void;
  decisionKind?: "vote" | "draw";
  openControl?: React.ReactNode;
}) {
  const { colors } = useDesignTheme();
  const ink = colors.onSecondaryContainer;
  const Icon = decisionKind === "vote" ? Vote : decisionKind === "draw" ? Dices : Route;
  const label = decisionKind === "vote" ? "Vote" : decisionKind === "draw" ? "Random Draw" : "Plan";
  const items = stopCount === 1 ? (decisionKind ? "choice" : "stop") : (decisionKind ? "choices" : "stops");
  const countText = decisionKind
    ? stopCount ? `${stopCount} mapped ${items}` : "No mapped choices"
    : stopCount ? `${stopCount} ${items}` : "No visible stops";
  return (
    <View
      testID={decisionKind ? "map-decision-focus" : "map-plan-focus"}
      style={{
        width: "100%",
        maxWidth: 396,
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingLeft: 10,
        paddingRight: 3,
        borderRadius: 14,
        backgroundColor: colors.secondaryContainer,
      }}
    >
      <Icon size={17} color={ink} />
      <View style={{ flex: 1, minWidth: 0, paddingVertical: 4 }}>
        <Text testID={decisionKind ? undefined : "map-plan-filter-name"} accessibilityLabel={`${label}: ${title}`} numberOfLines={1} ellipsizeMode="tail" style={{ color: ink, fontSize: 12, fontWeight: "700" }}>
          {title}
        </Text>
        <Text accessibilityLabel={decisionKind ? countText : stopCount ? `${stopCount} visible physical ${items}` : "No visible physical stops"} style={{ color: ink, fontSize: 10 }}>
          {countText}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexShrink: 0, alignItems: "center" }}>
        <IconButton label={`Fit ${label}`} onPress={onFit} disabled={!stopCount}>
          <Maximize size={15} color={ink} />
        </IconButton>
        {openControl ?? (onOpen && <IconButton label="View Plan" onPress={onOpen}>
          <BookOpen size={15} color={ink} />
        </IconButton>)}
        <IconButton label={`Exit ${label} Focus`} onPress={onExit}>
          <X size={16} color={ink} />
        </IconButton>
      </View>
    </View>
  );
}
