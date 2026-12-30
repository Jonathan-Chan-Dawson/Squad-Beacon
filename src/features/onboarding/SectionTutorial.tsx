import { Postcard } from "@/src/shared/Postcard";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { CalendarDays, CircleHelp, Lightbulb, MapPin, MessageCircle, Radio, Radar, Users, UserRound, X, type LucideIcon } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useIsFocused } from "expo-router";
import { Button, Txt, useTheme } from "@/src/shared/ui";
import { Dialog } from "@/src/shared/Dialogs";
import { hasActiveOverlay, subscribeToSheetStack } from "@/src/shared/overlays";
import { type IllustrationKey } from "./illustrations";
import {
  finishVisitorWelcome,
  noteVisitorWelcomeSeen,
  tutorialHandled,
  finishTutorial,
  skipSectionTips,
  visitorWelcomeHandled,
} from "./visitorEntry";

export const tutorials = {
  welcome: {
    label: "Welcome",
    title: "Welcome to Squad Beacon!",
    art: "welcome",
    copy: "A Ping asks who’s interested. A Beacon gives everyone a time and place.",
    tips: [
      ["Explore Beacons", "Browse public activities or see them on the Map."],
      ["Your Activity", "Find your current and upcoming plans here when you’re signed in."],
    ],
  },
  map: {
    label: "Map",
    title: "Welcome to the Map!",
    art: "discovery",
    copy: "Tap Ideas to add suggested activities to the map. Tap a spark to make one your own.",
    tips: [
      [
        "Beacon markers",
        "Tap a marker for activity details or a group of nearby Beacons.",
      ],
      ["Search and filters", "Find public Beacons and narrow what you see."],
      [
        "Friends and Sonar",
        "Friends appear when sharing is permitted. Sharing is optional.",
      ],
    ],
  },
  squads: {
    label: "Squads and Chats",
    title: "Find your people.",
    art: "noSquads",
    copy: "Keep your conversations and communities close.",
    tips: [
      ["Chats", "Open a conversation with your friends."],
      ["Squads", "Find or join a smaller group in Communities."],
      ["Organizations and Networks", "Explore broader communities."],
    ],
  },
  profile: {
    label: "Profile",
    title: "Make it yours.",
    art: "noFriends",
    copy: "Give friends a quick picture of what you’re up to.",
    tips: [
      ["Availability and status", "Let friends know when you’re free."],
      [
        "Current Activity and Up Next",
        "Show what you’re doing and see your next scheduled activity.",
      ],
      ["Profile sharing", "Personalize your profile and share it from here."],
    ],
  },
  create: {
    label: "Create",
    title: "Make something happen.",
    art: "plans",
    copy: "Have a time and place? Start a Beacon. Still figuring it out? Ask your friends first.",
    tips: [
      ["Ping", "See who’s interested before you commit."],
      ["Find a Time", "Compare when everyone is free."],
      ["Vote or Draw", "Let friends pick a favorite or choose at random."],
      ["Plan", "Link several Beacons into one outing."],
    ],
  },
} satisfies Record<
  string,
  {
    label: string;
    title: string;
    art: IllustrationKey;
    copy: string;
    tips: string[][];
  }
>;

export type Tutorial = keyof typeof tutorials;

type Sample = { text: string; icon: LucideIcon; label: string };
const examples: Record<Tutorial, [Sample, Sample]> = {
  welcome: [
    { label: "Ping", icon: Radar, text: "Anyone up for coffee later?" },
    { label: "Beacon", icon: Radio, text: "Coffee at the park · Saturday at 10 am" },
  ],
  map: [
    { label: "Beacon", icon: MapPin, text: "Tap a marker to see the plan, who’s going and how to join." },
    { label: "Ideas", icon: Lightbulb, text: "Tap Ideas, then a turquoise spark to start a draft. Tap Ideas again to clear them." },
  ],
  squads: [
    { label: "Chat", icon: MessageCircle, text: "Message a friend or talk through plans with your group." },
    { label: "Squad", icon: Users, text: "Find your group in Communities to see its members and upcoming Beacons." },
  ],
  profile: [
    { label: "Status", icon: UserRound, text: "Set yourself to Free and choose who can see it." },
    { label: "Location", icon: MapPin, text: "Location sharing is optional. You choose who sees you and for how long." },
  ],
  create: [
    { label: "Ping", icon: Radar, text: "Anyone up for coffee later?" },
    { label: "Beacon", icon: CalendarDays, text: "Coffee at the park · Saturday at 10 am" },
  ],
};

function TourExample({ item }: { item: Tutorial }) {
  const { semanticColors: colors } = useTheme();
  const [selected, setSelected] = useState(0);
  const options = examples[item];
  return (
    <View style={{ backgroundColor: colors.surfaceRaised, borderRadius: 16, overflow: "hidden" }}>
      <View style={{ flexDirection: "row" }}>
        {options.map(({ label, icon: Icon }, index) => {
          const color = index === selected ? colors.accent : colors.textSecondary;
          return (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
              accessibilityState={{ selected: index === selected }} onPress={() => setSelected(index)}
              style={{ flex: 1, minHeight: 46, padding: 6, alignItems: "center", justifyContent: "center",
                flexDirection: "row", gap: 6, borderBottomWidth: 2, borderColor: index === selected ? color : colors.border }}>
              <Icon color={color} size={17} />
              <Text style={{ flexShrink: 1, color, fontWeight: "600" }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text accessibilityLiveRegion="polite" style={{ color: colors.textPrimary, padding: 14, lineHeight: 20, fontSize: 14 }}>
        {options[selected].text}
      </Text>
    </View>
  );
}

export function SectionHint({ templates = false }: { templates?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const { semanticColors: colors } = useTheme();
  const Icon = expanded ? X : CircleHelp;
  return <View>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
      style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}>
      <Icon size={17} color={colors.accent} />
      <Text style={{ color: colors.accent, fontWeight: "600" }}>{templates ? "How templates work" : "How public plans work"}</Text>
    </Pressable>
    {expanded && <Txt muted>{templates ? "Pick an activity to start a draft. You can change the details and choose who gets invited before you share." : "Open a public Beacon to preview the plan. Sign in to join or request a spot. The host may need to approve you."}</Txt>}
  </View>;
}

export function TutorialDialog({
  item,
  close,
  automatic = false,
  visible = true,
}: {
  item: Tutorial;
  close: () => void;
  automatic?: boolean;
  visible?: boolean;
}) {
  const { styles, tokens, semanticColors: colors } = useTheme();
  const tutorial = tutorials[item];
  return (
    <Dialog closeLabel="Close tip" title={tutorial.title} visible={visible} onClose={close}>
      <View style={{ gap: tokens.space.sm }}>
        <View style={{ height: 92, borderRadius: 15, overflow: "hidden", backgroundColor: "#1D284C" }}>
          <Postcard shade={false} scene={item === "map" || item === "profile" ? "park" : item === "create" ? "sunset" : "twilight"} />
        </View>
        {automatic ? (
          <>
            <Txt muted>{item === "map" ? "Explore a plan or get an idea for your own."
              : item === "create" ? "Send a Ping to see who’s in. Use a Beacon when you know the details."
              : tutorial.copy}</Txt>
            <TourExample key={item} item={item} />
          </>
        ) : <Txt muted>{tutorial.copy}</Txt>}
        {!automatic && tutorial.tips.length > 0 && (
          <View style={{ gap: tokens.space.sm }}>
            {tutorial.tips.map(([label, description]) => (
              <View key={label} style={{ gap: tokens.space.xxs, paddingVertical: 4 }}>
                <Text style={styles.label}>{label}</Text>
                <Txt>{description}</Txt>
              </View>
            ))}
          </View>
        )}
        <Button
          compact
          title="Got it"
          onPress={close}
        />
        {automatic && <Pressable accessibilityRole="button" onPress={() => { skipSectionTips(); close(); }}
          style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.textSecondary }}>Skip all tips</Text>
        </Pressable>}
      </View>
    </Dialog>
  );
}

export function SectionTutorial({ item }: { item: Tutorial }) {
  const focused = useIsFocused();
  const hasOverlay = useSyncExternalStore(
    subscribeToSheetStack,
    hasActiveOverlay,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const close = useCallback(() => {
    if (item === "welcome") finishVisitorWelcome();
    else finishTutorial(item);
    setOpen(false);
  }, [item]);
  useEffect(() => {
    if (
      !focused ||
      open ||
      hasOverlay ||
      (item === "welcome" ? visitorWelcomeHandled() : tutorialHandled(item))
    )
      return;
    const timer = setTimeout(() => {
      if (hasActiveOverlay()) return;
      if (item === "welcome") noteVisitorWelcomeSeen();
      setOpen(true);
    }, 500);
    return () => clearTimeout(timer);
  }, [focused, hasOverlay, item, open]);
  return <TutorialDialog automatic item={item} close={close} visible={open && focused} />;
}
