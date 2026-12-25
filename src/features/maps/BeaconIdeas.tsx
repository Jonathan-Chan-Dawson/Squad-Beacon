import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronRight, Shuffle, Sparkles } from "lucide-react-native";
import { router } from "expo-router";
import { openGuestEntry } from "../auth/guestEntry";
import { useBeacon } from "@/src/shared/store";
import { Button, Sheet, useTheme } from "@/src/shared/ui";
import { ideas } from "./ideaCatalog";

export type IdeaSelection = { city?: string; recipe?: string };

function useCreateIdea() {
  const { userId } = useBeacon();
  return (recipe: string) => {
    const params = { recipe, editor: "yes" };
    if (!userId) openGuestEntry("/create", "create", undefined, params);
    else router.push({ pathname: "/create", params });
  };
}

export function BeaconIdeas({ initial, onChoose, sheet = false }: { sheet?: boolean; initial?: string; onChoose: (recipe: string) => void }) {
  const { semanticColors: colors, tokens } = useTheme();
  const [offset, setOffset] = useState(() => initial ? Math.max(0, ideas.findIndex((x) => x.recipe === initial))
    : Math.floor(Date.now() / 86400000) % ideas.length);
  return (
    <View testID="suggested-beacons" style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text accessibilityRole="header" style={{ flex: 1, ...tokens.type.titleSmall, color: colors.textPrimary, fontWeight: "600" }}>{sheet ? "Pick a starting point" : "Suggested Beacons"}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Shuffle suggestions" onPress={() => setOffset((offset + 3) % ideas.length)}
          style={{ minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" }}>
          <Shuffle color={colors.accent} size={19} />
        </Pressable>
      </View>
      {sheet && <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Choose a time and place before inviting anyone.</Text>}
      {[0, 1, 2].map((i) => {
        const idea = ideas[(offset + i * 47) % ideas.length];
        const Icon = tokens.categories[idea.category].icon;
        return <Pressable key={idea.recipe} accessibilityRole="button" accessibilityLabel={"Start " + idea.title}
          onPress={() => onChoose(idea.recipe)}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 56, gap: 12,
            borderBottomWidth: i === 1 ? 1 : 0, borderColor: colors.border, opacity: pressed ? 0.6 : 1,
            ...(i === 0 ? { backgroundColor: colors.surfaceRaised, borderRadius: 16, padding: 16, minHeight: 84 } : {}) })}>
          <Icon color={colors.accent} size={i === 0 ? 30 : 20} />
          <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: "600" }}>{idea.title}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{idea.minutes} min</Text>
          <ChevronRight size={16} color={colors.textSecondary} />
        </Pressable>;
      })}
    </View>
  );
}

export function HomeIdeas() {
  const create = useCreateIdea();
  return <BeaconIdeas onChoose={create} />;
}

export function MapIdeas({ selection, close }: { selection: IdeaSelection; close: () => void }) {
  const create = useCreateIdea();
  return (
    <Sheet visible title={selection.city ? "Ideas for " + selection.city : "Plan something here"} onClose={close}>
      <BeaconIdeas sheet initial={selection.recipe} onChoose={(recipe) => { close(); create(recipe); }} />
      <Button secondary title="All templates" icon={<Sparkles size={17} />} onPress={() => { close(); router.push("/beacon-templates"); }} />
    </Sheet>
  );
}
