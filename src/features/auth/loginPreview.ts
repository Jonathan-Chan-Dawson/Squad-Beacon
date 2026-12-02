import {
  Bookmark, CalendarDays, ClipboardList, Compass, FileText, Heart,
  MessageCircle, RadioTower, Sparkles, UserRound, Users, Vote,
} from "lucide-react-native";

export const loginPreviews = {
  friends: {
    title: "Make plans with your people", icon: Users,
    detail: "Sign in to see your friends and invite them to something.",
    example: ["Saturday coffee walk", "A Beacon you could share with friends"],
  },
  chats: {
    title: "Pick up the conversation", icon: MessageCircle,
    detail: "Sign in to message friends and coordinate with your group.",
    example: ["Weekend crew", "Want to meet by the park entrance?"],
  },
  communities: {
    title: "Find your people", icon: Users,
    detail: "Sign in to explore and join Squads, Organizations, and Networks.",
    example: ["Lakefront Runners", "Squad · Weekend runs and casual meetups"],
  },
  profile: {
    title: "Make it your profile", icon: UserRound,
    detail: "Sign in to add a photo, share your interests, and feature a Beacon.",
    example: ["Jordan Lee", "Weekend hikes · Photography · Board games"],
  },
  upcoming: {
    title: "See what’s coming up", icon: CalendarDays,
    detail: "Sign in to see the Beacons you’re hosting or joining.",
    example: ["Pickup volleyball", "Saturday · 10:30 AM"],
  },
  history: {
    title: "Look back at your Beacons", icon: RadioTower,
    detail: "Sign in to revisit the activities you hosted or joined.",
    example: ["Lakefront sketch walk", "A past Beacon with friends"],
  },
  collections: {
    title: "Keep your favorites handy", icon: Bookmark,
    detail: "Sign in to revisit your saved items.",
    example: ["Coffee spots to try", "A saved list for your next get-together"],
  },
  albums: {
    title: "Revisit your memories", icon: Bookmark,
    detail: "Sign in to see your albums.",
    example: ["Saturday in the park", "A photo album from a Beacon"],
  },
  interests: {
    title: "Share what you’re into", icon: Heart,
    detail: "Sign in to add interests and make it easier to find things to do together.",
    example: ["Interests", "Photography · Pickleball · Live music"],
  },
  drafts: {
    title: "Pick up a draft", icon: FileText,
    detail: "Sign in to return to the Beacons you were working on.",
    example: ["Friday board games", "Draft · Add a time and invite your people"],
  },
  templates: {
    title: "Reuse a setup you like", icon: Bookmark,
    detail: "Sign in to open your saved Beacon templates.",
    example: ["Weekly study table", "Saved template · Study · Friends"],
  },
  create: {
    title: "Bring people together", icon: RadioTower,
    detail: "Sign in to create a Beacon, choose a place, and invite your people.",
    example: ["Afternoon coffee", "Social · Pick a time and place"],
  },
  plans: {
    title: "Put the day together", icon: ClipboardList,
    detail: "Sign in to make or open a Plan with your group.",
    example: ["Saturday out", "Coffee walk → Bookshop → Dinner"],
  },
  responses: {
    title: "See what needs your reply", icon: Vote,
    detail: "Sign in to respond to invitations, Pings, and group decisions.",
    example: ["Coffee this weekend?", "Interested · Maybe · Pass"],
  },
  planning: {
    title: "Ask the group", icon: Vote,
    detail: "Sign in to start or respond to a Ping, Find a Time, Vote, or Random Draw.",
    example: ["When can everyone meet?", "Saturday morning or Sunday afternoon"],
  },
  beacon: {
    title: "Open the Beacon", icon: RadioTower,
    detail: "Sign in to see the activity and any details shared with you.",
    example: ["Park picnic", "Overview · People · Chat"],
  },
  location: {
    title: "Choose who can find you", icon: Compass,
    detail: "Sign in to manage your location sharing.",
  },
  shop: {
    title: "Find a look you like", icon: Sparkles,
    detail: "Sign in to browse cosmetics and see your collection.",
    example: ["Beacon looks", "Frames · Backgrounds · Projector effects"],
  },
} as const;

export type LoginPreviewKind = keyof typeof loginPreviews;

const byRoute: Partial<Record<string, LoginPreviewKind>> = {
  activity: "beacon", "your-activity": "upcoming", calendar: "upcoming",
  friends: "friends", "find-friends": "friends", communities: "communities",
  "community-directory": "communities", organizations: "communities",
  squad: "communities", organization: "communities", space: "communities",
  messages: "chats", "squad-chat": "chats", person: "profile",
  "beacon-templates": "templates", create: "create", plans: "plans",
  plan: "plans", "plan-editor": "plans", responses: "responses",
  council: "planning", councils: "planning", planning: "planning",
  library: "collections", "my-collection": "collections", location: "location",
  "beacon-shop": "shop",
};

export function loginPreviewKind(destination: string, params?: Record<string, string>): LoginPreviewKind | undefined {
  const [, route, , nested] = destination.split("/");
  if (route === "activity" && nested === "chat") return "chats";
  if (route === "squads") return params?.section?.toLowerCase() === "chats" ? "chats" : "communities";
  if (route === "profile") {
    if (params?.section === "Beacons") return "history";
    if (params?.section === "About") return "interests";
    return "profile";
  }
  return Object.hasOwn(byRoute, route) ? byRoute[route] : undefined;
}
