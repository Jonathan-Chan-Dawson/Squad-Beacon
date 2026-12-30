import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  ArrowRight, Bike, Binoculars, Bird, BookOpen, CakeSlice, Camera, Car, ChevronRight,
  Clapperboard, Code, Coffee, Dumbbell, Fish, Footprints, Gamepad2, GraduationCap, Guitar,
  Lightbulb, Mic, Mountain, Music, PartyPopper, Plane, Sailboat, ShoppingBag, Shuffle,
  Sparkles, Tent, Trees, Users, Utensils, Volleyball, Waves,
} from "lucide-react-native";
import { router } from "expo-router";
import { openGuestEntry } from "../auth/guestEntry";
import { useBeacon } from "@/src/shared/store";
import { useTheme } from "@/src/shared/ui";
import { ideas } from "./ideaCatalog";
import type { MapContextPoint } from "./contextFilters";
import { MapCallout } from "./MapCallout";
import { MapTooltipClose, MapTooltipShell } from "./MapTooltipShell";

// Match the activity before falling back to its broader category.
const artwork: [RegExp, typeof Sparkles][] = [
  [/coffee/i, Coffee], [/live music|concert/i, Guitar], [/karaoke/i, Mic],
  [/cycling|bike/i, Bike], [/drive|ride|carpool|road trip/i, Car],
  [/swimming|beach|lake day|hot tub/i, Waves], [/walking|walk|running/i, Footprints],
  [/hiking|climbing/i, Mountain], [/birdwatch/i, Bird], [/camping/i, Tent],
  [/kayak|canoe|boating/i, Sailboat], [/stargazing/i, Sparkles],
  [/fishing/i, Fish], [/photo/i, Camera], [/park|outdoors/i, Trees],
  [/dance|festival/i, Music], [/birthday/i, CakeSlice], [/party|celebration/i, PartyPopper],
  [/ball|soccer|rugby|tennis|badminton/i, Volleyball],
  [/fitness|gym/i, Dumbbell], [/dessert/i, CakeSlice],
  [/food|lunch|dinner|picnic/i, Utensils], [/gaming|game night/i, Gamepad2],
  [/entertainment/i, Clapperboard], [/coding/i, Code], [/reading|library/i, BookOpen],
  [/study|learning/i, GraduationCap], [/brainstorm/i, Lightbulb], [/trip/i, Plane],
  [/shopping|errands/i, ShoppingBag], [/discovery/i, Binoculars], [/hangout/i, Users],
];

function ideaIcon(idea: typeof ideas[number]) {
  return artwork.find(([match]) => match.test(idea.title))?.[1] ??
    artwork.find(([match]) => match.test(idea.groupId ?? ""))?.[1];
}

const ideaIcons = Object.fromEntries(ideas.map(idea => [idea.recipe, ideaIcon(idea)]));

export function MapIdeaPreview({ point, anchor, bounds, close, shuffle }: {
  point: MapContextPoint;
  anchor: { x: number; y: number };
  bounds: React.ComponentProps<typeof MapCallout>["bounds"];
  close: () => void;
  shuffle: () => void;
}) {
  const create = useCreateIdea();
  const { semanticColors: colors, tokens, resolvedAppearance } = useTheme();
  const idea = ideas.find(item => item.recipe === point.ideaRecipe);
  if (!idea) return null;
  const Icon = ideaIcons[idea.recipe] ?? tokens.categories[idea.category].icon;
  const teal = resolvedAppearance === "dark" ? "#65EADD" : "#006D68";
  return (
    <MapCallout testID="map-idea-callout" compact pointWhenClamped maxWidth={310}
      anchor={anchor} bounds={bounds} markerClearance={{above: 24, below: 44}} onDismiss={close}>
      <MapTooltipShell testID="map-idea-preview" gap={10}>
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: teal + "18",
              alignItems: "center", justifyContent: "center" }}>
              <Icon color={teal} size={24} />
            </View>
            <View style={{flex: 1, gap: 3}}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Sparkles size={13} color={teal} />
                <Text style={{fontSize: 12, color: teal, fontWeight: "600"}} numberOfLines={1}>Idea · {idea.minutes} min</Text>
              </View>
              <Text accessibilityRole="header" style={{fontSize: 18, fontWeight: "700", color: colors.textPrimary}}>{idea.title}</Text>
            </View>
            <MapTooltipClose label="Close idea" onClose={close} />
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
            {point.ideaCity} · Choose a meeting spot when you plan.
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={"Plan " + idea.title}
              onPress={() => { close(); create(idea.recipe); }}
              style={({pressed}) => ({flex: 1, minHeight: 44, flexDirection: "row", justifyContent: "center", alignItems: "center",
                borderRadius: 12, backgroundColor: teal, gap: 8, opacity: pressed ? 0.7 : 1})}>
              <Text style={{color: colors.surface, fontSize: 15, fontWeight: "700"}}>Start a plan</Text>
              <ArrowRight color={colors.surface} size={17} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Try another idea" onPress={shuffle}
              style={({pressed}) => ({width: 46, height: 44, alignItems: "center", justifyContent: "center",
                borderRadius: 12, backgroundColor: pressed ? teal + "32" : colors.surfaceRaised})}>
              <Shuffle color={colors.textPrimary} size={19} />
            </Pressable>
          </View>
        </ScrollView>
      </MapTooltipShell>
    </MapCallout>
  );
}

function useCreateIdea() {
  const { userId } = useBeacon();
  return (recipe: string) => {
    const params = { recipe, editor: "yes" };
    if (!userId) openGuestEntry("/create", "create", undefined, params);
    else router.push({ pathname: "/create", params });
  };
}

export function HomeIdeas() {
  const onChoose = useCreateIdea();
  const { semanticColors: colors, tokens } = useTheme();
  const [offset, setOffset] = useState(() => Math.floor(Date.now() / 86400000) % ideas.length);
  return (
    <View testID="suggested-beacons" style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text accessibilityRole="header" style={{ flex: 1, ...tokens.type.titleSmall, color: colors.textPrimary, fontWeight: "600" }}>Suggested Beacons</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Shuffle suggestions" onPress={() => setOffset((offset + 3) % ideas.length)}
          style={{ minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" }}>
          <Shuffle color={colors.accent} size={19} />
        </Pressable>
      </View>
      {[0, 1, 2].map((i) => {
        const idea = ideas[(offset + i * 47) % ideas.length];
        const Icon = ideaIcons[idea.recipe] ?? tokens.categories[idea.category].icon;
        return <Pressable key={idea.recipe} accessibilityRole="button" accessibilityLabel={"Start " + idea.title}
          onPress={() => onChoose(idea.recipe)}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 55, gap: 11,
            borderBottomWidth: i < 2 ? 1 : 0, borderColor: colors.border, paddingVertical: 7,
            opacity: pressed ? 0.65 : 1 })}>
          <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: colors.surfaceSelected,
            alignItems: "center", justifyContent: "center" }}>
            <Icon color={colors.accent} size={18} />
          </View>
          <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: "600" }}>{idea.title}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{idea.minutes} min</Text>
          <ChevronRight size={16} color={colors.textSecondary} />
        </Pressable>;
      })}
    </View>
  );
}
