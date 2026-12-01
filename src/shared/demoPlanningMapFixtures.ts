import { makeBeaconDraft } from "@/src/features/planning/domain";
import type { PlanningThreadKind } from "@/src/features/planning/types";
import { friendIds } from "./domain";
import type { Category, Data } from "./types";

const chicago = [
  ["Logan Square", 41.928, -87.709], ["West Loop", 41.883, -87.666],
  ["Andersonville", 41.980, -87.668], ["Lincoln Park", 41.917, -87.651],
  ["Portage Park", 41.955, -87.764], ["Humboldt Park", 41.902, -87.725],
  ["Pilsen", 41.854, -87.675], ["Hyde Park", 41.797, -87.598],
  ["Beverly", 41.719, -87.679], ["Evanston", 42.043, -87.692],
  ["Oak Park", 41.887, -87.789],
] as const;
const auburn = [
  ["Downtown Auburn", 32.608, -85.478], ["North Auburn", 32.644, -85.515],
  ["Chewacla", 32.551, -85.475], ["Downtown Opelika", 32.649, -85.378],
  ["Loachapoka", 32.606, -85.591], ["Waverly", 32.735, -85.581],
  ["Beauregard", 32.526, -85.414], ["Salem", 32.595, -85.236],
  ["Smiths Station", 32.542, -85.097],
] as const;
const otherCities = [
  ["Milwaukee", 43.055, -87.943, "America/Chicago"],
  ["Madison", 43.077, -89.429, "America/Chicago"],
  ["Indianapolis", 39.797, -86.157, "America/Indiana/Indianapolis"],
  ["Detroit", 42.363, -83.093, "America/Detroit"],
  ["Cleveland", 41.477, -81.692, "America/New_York"],
  ["St. Louis", 38.620, -90.267, "America/Chicago"],
  ["Minneapolis", 44.952, -93.273, "America/Chicago"],
  ["Nashville", 36.165, -86.808, "America/Chicago"],
  ["Birmingham", 33.521, -86.838, "America/Chicago"],
  ["Montgomery", 32.361, -86.270, "America/Chicago"],
  ["Atlanta", 33.768, -84.369, "America/New_York"],
  ["Charlotte", 35.219, -80.817, "America/New_York"],
  ["New Orleans", 29.955, -90.101, "America/Chicago"],
  ["Austin", 30.284, -97.768, "America/Chicago"],
  ["Denver", 39.736, -104.959, "America/Denver"],
  ["Seattle", 47.668, -122.322, "America/Los_Angeles"],
] as const;

const kinds = ["ping", "time", "vote", "draw"] as const;
const ideas = [
  { category: "Social", ping: "Coffee after work?", time: "Find a time for coffee", vote: "Pick a coffee order", draw: "Draw a coffee chat topic", choices: ["Coffee and pastries", "Tea and a snack"] },
  { category: "Fitness", ping: "Anyone up for a walk?", time: "Find a time for a group walk", vote: "Choose our walk length", draw: "Draw a warm-up challenge", choices: ["A quick loop", "A longer walk"] },
  { category: "Creative", ping: "Want to sketch together?", time: "Find a time to sketch", vote: "Choose our sketch theme", draw: "Draw a sketch prompt", choices: ["Street scenes", "Trees and flowers"] },
  { category: "Gaming", ping: "Board games this week?", time: "Find a time for board games", vote: "Pick a game for the group", draw: "Draw the first game", choices: ["Cooperative game", "Quick card game"] },
  { category: "Study", ping: "Anyone free to study?", time: "Find a time to study", vote: "Choose a study format", draw: "Draw a study topic", choices: ["Quiet focus", "Work through questions"] },
  { category: "Other", ping: "Help with a cleanup?", time: "Find a time for a cleanup", vote: "Choose our cleanup project", draw: "Draw a cleanup team task", choices: ["Litter pickup", "Sort supplies"] },
  { category: "Social", ping: "Anyone free for lunch?", time: "Find a time for lunch", vote: "Pick a lunch spot", draw: "Draw a lunch theme", choices: ["Sandwiches", "Noodles"] },
  { category: "Fitness", ping: "Anyone down for pickleball?", time: "Find a time for pickleball", vote: "Pick a court format", draw: "Draw the first matchup", choices: ["Doubles", "Rotating pairs"] },
  { category: "Creative", ping: "Want to make a zine?", time: "Find a time for zine making", vote: "Pick a zine theme", draw: "Draw a writing prompt", choices: ["Neighborhood stories", "Tiny adventures"] },
] as const;

const beaconIdeas = [
  ["Sunset bike ride", "Fitness"], ["Park yoga", "Fitness"], ["Pickup volleyball", "Fitness"],
  ["Open-air watercolor", "Creative"], ["Film photo walk", "Creative"], ["Acoustic jam", "Creative"],
  ["Puzzle swap", "Gaming"], ["Arcade night", "Gaming"], ["Co-op tournament", "Gaming"],
  ["Language practice", "Study"], ["Exam review circle", "Study"], ["Library writing hour", "Study"],
  ["Book and coffee swap", "Social"], ["Weekend brunch", "Social"], ["Baking exchange", "Social"],
  ["Community garden workday", "Other"], ["Repair cafe", "Other"], ["Trail cleanup", "Other"],
] as const satisfies readonly (readonly [string, Category])[];

/** Add widely distributed, fictional Beacons and group asks to the demo Map. */
export function addDemoPlanningMapFixtures(data: Data, viewer: string, now: number) {
  if (!data.is_demo || data.viewer_id !== viewer) return;
  const friends = new Set(friendIds(data, viewer));
  const at = (hours: number) => new Date(now + hours * 3600000).toISOString();
  const addArea = (
    area: string,
    hubs: readonly (readonly [string, number, number, string?])[],
    perHub: number,
    hostIds: string[],
  ) => {
    const hosts = hostIds.filter((id) => friends.has(id));
    for (const [hubIndex, [place, lat, lng, timezone = "America/Chicago"]] of hubs.entries()) {
      for (let index = 0; index < 8; index++) {
        const id = `map-beacon-variety-${area}-${hubIndex}-${index}`;
        const [title, category] = beaconIdeas[(hubIndex * 5 + index) % beaconIdeas.length];
        const phase = (index + 1) * 2.399963 + hubIndex + 1.15;
        const radius = (area === "regional" ? 0.059 : 0.039) * Math.sqrt((index + 1) / 8);
        const starts = index % 4 === 0 ? -0.4 : 3 + (hubIndex * 11 + index * 7) % 60;
        const squad = index === 1 && area === "chicago"
          ? { id: "map-demo-roaming-crew", host: "map-friend-0" }
          : index === 1 && area === "auburn"
            ? { id: "auburn-hoops", host: "neighbor-22" }
            : undefined;
        const owner = squad?.host ?? (index % 3 === 0 || !hosts.length ? viewer : hosts[(hubIndex + index) % hosts.length]);
        data.activities.push({
          id, owner_id: owner,
          title: `${title} · ${place}`, category, description: "", mode: "squad",
          audience: squad ? "squad" : "friends", audience_id: squad?.id ?? null, timezone, status: "scheduled",
          starts_at: at(starts), ends_at: at(starts + 1 + index % 3),
          approval_required: index % 7 === 6, goal_id: null, habit_id: null,
          plan_id: null, plan_step_index: null, aspiration_ids: [],
        });
        data.places.push({
          activity_id: id, label: place, online_url: null,
          latitude: lat + radius * Math.cos(phase),
          longitude: lng + radius * Math.sin(phase) / Math.cos(lat * Math.PI / 180),
        });
      }
      for (let index = 0; index < perHub; index++) {
        const kind: PlanningThreadKind = kinds[index % kinds.length];
        const idea = ideas[(hubIndex + Math.floor(index / kinds.length)) % ideas.length];
        const id = `map-planning-spread-${area}-${hubIndex}-${index}`;
        const owner = (index + hubIndex) % perHub < perHub / 4 && hosts.length
          ? hosts[(hubIndex + index) % hosts.length]
          : viewer;
        const phase = (index + 1) * 2.399963 + hubIndex;
        const radius = 0.027 * Math.sqrt((index + 1) / perHub);
        const closes = 18 + (hubIndex * 7 + index * 11) % 48;
        const title = `${idea[kind]} · ${place}`;
        const draft = {
          ...makeBeaconDraft(new Date(at(closes + 4)), 60),
          title, label: place, category: idea.category, timezone, audience: "friends" as const,
          latitude: lat + radius * Math.cos(phase),
          longitude: lng + radius * Math.sin(phase) / Math.cos(lat * Math.PI / 180),
        };
        const choices = kind === "vote" || kind === "draw";
        data.planning_threads.push({
          id, owner_id: owner, coowner_ids: [], kind, title, body: "",
          audience: "friends", audience_id: null, deadline_at: at(closes), status: "open",
          payload: choices ? null : draft, resolution_policy: "explicit",
          winner_proposal_id: null, replaced_from_proposal_id: null,
          materialized_activity_id: null, created_at: at(-32 - index), resolved_at: null,
          ...(kind === "time" ? { slots_revision: 1 } : {}),
        });
        if (kind === "time") {
          (data.planning_slots ??= []).push(...[4, 8, 28].map((offset, position) => ({
            id: `${id}-slot-${position}`, thread_id: id, retired_at: null, position, timezone,
            starts_at: at(closes + offset), ends_at: at(closes + offset + 1),
          })));
        }
        if (choices) {
          // A shared physical place lets the Map show one pin for the whole decision.
          data.planning_proposals.push(...idea.choices.map((choice, position) => ({
            id: `${id}-option-${position}`, thread_id: id, author_id: owner,
            payload: { ...draft, title: choice }, approved: true, disqualified_at: null,
            created_at: at(-32 - index), activity_id: null,
          })));
        }
      }
    }
  };
  addArea("chicago", chicago, 12, ["maya", "jordan"]);
  addArea("auburn", auburn, 12, ["map-region-auburn-friend-0", "map-region-auburn-friend-1"]);
  addArea("regional", otherCities, 4, ["maya", "jordan"]);
}
