import { View } from "react-native";
import { Waves, Sun, Clover, Flower2, Sparkles, Mountain, MoonStar, Cherry, Cloud, Citrus, Flame, Flower, Snowflake, Sprout, Zap, Orbit, Shell, Gem, AudioLines, Compass } from "lucide-react-native";
import { collections, getRewardLook } from "../rewardLooks";

const motifs = {
  lagoon: Waves,
  solstice: Sun,
  clover: Clover,
  iris: Flower2,
  nova: Sparkles,
  alpine: Mountain,
  midnight: MoonStar,
  sakura: Cherry,
  drift: Cloud,
  citrus: Citrus,
  ember: Flame,
  bloom: Flower,
  glacier: Snowflake,
  bamboo: Sprout,
  thunder: Zap,
  cosmos: Orbit,
  reef: Shell,
  jade: Gem,
  pulse: AudioLines,
  atlas: Compass,
};

/** The same mark appears in the store, the people rail, and full-size cards. */
export function CollectionArt({ item, size = 54 }: { item?: string; size?: number }) {
  const look = getRewardLook(item);
  if (!look || !("collection" in look)) return null;
  const Icon = motifs[look.collection];
  const [, ink, glint] = collections[look.collection];
  return (
    <View pointerEvents="none" aria-hidden testID="collection-art"
      style={{ position: "absolute", top: 0, right: 0, width: size, height: size, overflow: "hidden" }}>
      <View style={{ position: "absolute", top: size * 0.08, right: size * 0.08, opacity: 0.23,
        transform: [{ rotate: "14deg" }] }}>
        <Icon size={size * 0.78} strokeWidth={1.5} color={ink} />
      </View>
      <View style={{ position: "absolute", top: size * 0.68, left: size * 0.12, opacity: 0.65 }}>
        <Sparkles size={size * 0.23} color={glint} />
      </View>
    </View>
  );
}
