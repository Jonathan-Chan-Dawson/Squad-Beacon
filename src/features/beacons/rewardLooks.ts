import type { Href } from "expo-router";

export const priceText = (value: number, scale = 12600) =>
  (value / scale).toLocaleString(undefined, { maximumFractionDigits: 4 });

export const collections = {
  lagoon: ["Lagoon", "#41C9C0", "#ADECCC"],
  solstice: ["Solstice", "#FBAD49", "#F46271"],
  clover: ["Clover", "#62BE85", "#E2F491"],
  iris: ["Iris", "#9D88ED", "#EFB2F8"],
  nova: ["Nova", "#FA809A", "#FEDB9E"],
  alpine: ["Alpine", "#85B6EF", "#DBF3FA"],
  midnight: ["Midnight", "#717EDB", "#93EDF9"],
  sakura: ["Sakura", "#F9A7CA", "#EEC8F9"],
  drift: ["Drift", "#74C7F2", "#FCFAC9"],
  citrus: ["Citrus", "#D7CB49", "#F4AC67"],
  ember: ["Campfire", "#EE7953", "#FFE19B"],
  bloom: ["Wildflower", "#D680DD", "#FADB99"],
  glacier: ["Glacier", "#93E1FF", "#BCB9FF"],
  bamboo: ["Bamboo", "#94BD61", "#76EEDC"],
  thunder: ["Thunder", "#D9A766", "#C5C1FC"],
  cosmos: ["Cosmos", "#B198F7", "#8AB1FD"],
  reef: ["Reef", "#FF8C74", "#7CD2CE"],
  jade: ["Jade", "#46BA91", "#ABDFE5"],
  pulse: ["Pulse", "#E376AD", "#A89FFA"],
  atlas: ["Atlas", "#778ECB", "#F29D91"],
} as const;
const series = {
  card: ["Card", 25],
  profile_set: ["Set", 35],
  community: ["Banner", 40],
  ring: ["Ring", 15],
  status: ["Stamp", 10],
  skin: ["Skin", 60],
  frame: ["Frame", 30],
  beam: ["Beam", 20],
} as const;
type SeriesSlot = keyof typeof series;
export type CollectionId = keyof typeof collections;
type SeriesId = `${CollectionId}-series-${SeriesSlot}`;
type SeriesLook = { name: string; color: string; price: number; slot: SeriesSlot; beam?: string; collection: CollectionId };

const seriesLooks = Object.fromEntries(
  (Object.keys(collections) as CollectionId[]).flatMap((collection, index) => {
    const [theme, color, beam] = collections[collection];
    return (Object.keys(series) as SeriesSlot[]).map((slot) => {
      const [suffix, price] = series[slot];
      return [`${collection}-series-${slot}`, {
        name: theme + " " + suffix, slot, color, collection,
        price: price * (1 + Math.floor(index / 5)),
        ...(slot === "skin" ? { beam } : {}),
      }];
    });
  }),
) as Record<SeriesId, SeriesLook>;

export const rewardLooks = {
  classic: { name: "Classic", slot: "skin", color: "#65E5E8", price: 0 },
  "ember-beam": {
    name: "Ember Beam",
    slot: "beam",
    color: "#FFC266",
    price: 100,
  },
  "prism-frame": {
    name: "Prism Frame",
    slot: "frame",
    color: "#C7A8FF",
    price: 250,
  },
  "static-bloom": {
    name: "Static Bloom",
    slot: "card",
    color: "#B19AFF",
    price: 350,
  },
  aurora: {
    name: "Aurora",
    slot: "skin",
    color: "#B7A3FF",
    beam: "#56E9CF",
    price: 500,
  },
  celestial: {
    name: "Celestial",
    slot: "skin",
    color: "#B7D7FF",
    beam: "#A498FF",
    price: 1200,
  },
  legendary: {
    name: "Legendary",
    slot: "skin",
    color: "#FFE29B",
    beam: "#FFAC51",
    price: 3500,
  },
  "starter-ring": {
    name: "Halo Ring",
    slot: "ring",
    color: "#BDA4FF",
    price: 75,
  },
  "signal-stamp": {
    name: "Signal Stamp",
    slot: "status",
    color: "#67DBD1",
    price: 150,
  },
  "lavender-signal": {
    name: "Lavender Signal Set",
    slot: "profile_set",
    color: "#C19BF8",
    price: 500,
  },
  "community-backdrop": {
    name: "Gathering Glow",
    slot: "community",
    color: "#74CBBE",
    price: 650,
  },
  "level-five-ring": {
    name: "Spark Ring",
    slot: "ring",
    color: "#85DAFA",
    price: 0,
  },
  "level-ten-accent": {
    name: "Relay Accent",
    slot: "profile_set",
    color: "#EFA8D7",
    price: 0,
  },
  "level-twenty-flair": {
    name: "Orbit Flair",
    slot: "frame",
    color: "#F0BA6D",
    price: 0,
  },
  ...seriesLooks,
} as const;

export type LookId = keyof typeof rewardLooks;
export type EquippedLooks = Partial<Record<string, string>>;
export type RewardTarget =
  "activity" | "profile" | "squad" | "space" | "organization";

export const lookSlots = {
  activity: ["skin", "beam", "frame", "card"],
  profile: ["ring", "profile", "profile_card", "status"],
  squad: ["community"],
  space: ["community"],
  organization: ["community"],
} satisfies Record<RewardTarget, string[]>;

export const lookSlotLabels: Record<string, string> = {
  skin: "Beacon skin",
  beam: "Projector beam",
  frame: "Beacon frame",
  card: "Beacon card",
  ring: "Avatar ring",
  profile: "Profile",
  profile_card: "Profile card",
  status: "Status",
  community: "Community card",
  profile_set: "Profile set",
};

export function getRewardLook(id: string | undefined) {
  return id && Object.hasOwn(rewardLooks, id)
    ? rewardLooks[id as LookId]
    : undefined;
}

export function beaconMapLook(looks: EquippedLooks | undefined) {
  const skin =
    looks?.skin === "classic" ? undefined : getRewardLook(looks?.skin);
  return {
    frame: getRewardLook(looks?.frame)?.color ?? skin?.color,
    beam:
      getRewardLook(looks?.beam)?.color ??
      (skin && "beam" in skin ? skin.beam : undefined),
  };
}

export function rewardsHref(type: RewardTarget, id?: string): Href {
  return `/beacon-shop?type=${type}${id ? `&target=${encodeURIComponent(id)}` : ""}` as Href;
}

export function rewardTint(id: string | undefined, opacity = "20") {
  const look = getRewardLook(id);
  return look ? look.color + opacity : undefined;
}

export async function recordRewardDiscovery(
  viewer: string,
  action: "map" | "people",
  entity?: string,
) {
  const { supabase } = await import("@/src/shared/supabase");
  return supabase?.rpc("beacon_rewards", {
    p_viewer: viewer,
    p_action: "checkpoint",
    p_args: { action, ...(entity ? { entity } : {}) },
  });
}
