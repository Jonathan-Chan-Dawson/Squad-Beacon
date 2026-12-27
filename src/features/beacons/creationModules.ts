import type { BeaconControlValues } from "./controls";
export type CreationModuleField = Extract<{
  [K in keyof BeaconControlValues]: BeaconControlValues[K] extends boolean
    ? K
    : never;
}[keyof BeaconControlValues], `enable_${string}`>;
export const creationModules: {
  field: CreationModuleField;
  name: string;
  family: "Social" | "Collaboration" | "Media";
  description: string;
}[] = [
  {
    field: "enable_chat",
    name: "Chat",
    family: "Social",
    description: "Message the group.",
  },
  {
    field: "enable_experiences",
    name: "Beacon Memories",
    family: "Social",
    description: "Share photos and short videos.",
  },
  {
    field: "enable_comments",
    name: "Comments",
    family: "Social",
    description: "Ask questions on the overview.",
  },
  {
    field: "enable_reactions",
    name: "Reactions",
    family: "Social",
    description: "Respond with emoji.",
  },
  {
    field: "enable_checklist",
    name: "Checklist",
    family: "Collaboration",
    description: "Track tasks and what to bring.",
  },
  {
    field: "enable_journal",
    name: "Beacon Sketchboard",
    family: "Collaboration",
    description: "Keep notes private or share them.",
  },
  {
    field: "enable_focus",
    name: "Timer",
    family: "Collaboration",
    description: "Count down or run a Pomodoro.",
  },
  {
    field: "enable_scoreboard",
    name: "Teams / Scoreboard",
    family: "Collaboration",
    description: "Split into teams and keep score.",
  },
  {
    field: "enable_music",
    name: "Music link",
    family: "Media",
    description: "Share what to listen to.",
  },
];
export function recommendedCreationModules(
  category: string,
): CreationModuleField[] {
  return category === "Study"
    ? ["enable_focus", "enable_checklist"]
    : category === "Fitness"
      ? ["enable_scoreboard"]
      : ["enable_chat", "enable_experiences"];
}
