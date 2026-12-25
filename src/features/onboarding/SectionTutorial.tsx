import { BeaconMark } from "@/src/shared/BeaconMark";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { CircleHelp, X } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useIsFocused } from "expo-router";
import { Button, Txt, useTheme } from "@/src/shared/ui";
import { Dialog } from "@/src/shared/Dialogs";
import { hasActiveOverlay, subscribeToSheetStack } from "@/src/shared/overlays";
import { BeaconIllustration, type IllustrationKey } from "./illustrations";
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
    copy: "The turquoise spark marks an idea you can host. Tap it to choose a time and place.",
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
    copy: "Choose the tool that fits what you need.",
    tips: [
      ["Beacon", "Make an activity happen."],
      ["Ping", "See who’s interested."],
      [
        "Vote or Find a Time",
        "Decide together or coordinate availability. Draw can make a random choice.",
      ],
      ["Plan", "Organize activities and ideas."],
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

const guestCopy: Record<Tutorial, string> = {
  welcome: tutorials.welcome.copy,
  map: "A turquoise spark is an idea you can host. Tap a Beacon to see a plan, or a Ping to see who’s interested.",
  squads: "A Squad keeps one group’s plans and chat together. Sign in to start one or join your friends.",
  profile: "Set yourself to Free when you want company. You choose who can see your status and location.",
  create: "Tap each example to see how an idea becomes a plan. Nothing here gets sent.",
};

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
  const [example, setExample] = useState("Ping");
  const tutorial = tutorials[item];
  return (
    <Dialog closeLabel="Close tip" title={tutorial.title} visible={visible} onClose={close}>
      <View style={{ gap: tokens.space.sm }}>
        <View style={{ alignItems: "center" }}>
          {item === "welcome" ? <BeaconMark size={62} /> : <BeaconIllustration name={tutorial.art} size={62} />}
        </View>
        {automatic ? (
          <>
            <Txt>{guestCopy[item]}</Txt>
            {item === "create" && <>
              <View style={{ flexDirection: "row" }}>
                {["Ping", "Beacon"].map(name => <Pressable key={name} accessibilityRole="button"
                  accessibilityState={{selected: name === example}} onPress={() => setExample(name)}
                  style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center",
                    borderBottomWidth: 2, borderColor: example === name ? colors.accent : colors.border }}>
                  <Text style={{ color: example === name ? colors.accent : colors.textSecondary }}>{name}</Text>
                </Pressable>)}
              </View>
              <Txt muted>{example === "Ping" ? "Anyone up for coffee later?" : "Coffee at the park · Saturday at 10 am"}</Txt>
            </>}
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
          title={item === "welcome" ? "Let’s explore" : "Got it"}
          onPress={close}
        />
        {automatic && <Pressable accessibilityRole="button" onPress={() => { skipSectionTips(); close(); }}
          style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.textSecondary }}>Skip all tips</Text>
        </Pressable>}
        {item === "welcome" && (
          <Button compact secondary title="Skip introduction" onPress={close} />
        )}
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
