import type { Activity } from "@/src/shared/types";

// The marker describes an ordinary Beacon. It never grants visibility or access.
export const DROP_IN_PREFIX = "Drop-in · ";
export const DROP_IN_TITLE_LIMIT = 120 - DROP_IN_PREFIX.length;

export function isDropIn(activity: Activity) {
  return activity.mode !== "solo" && activity.title.startsWith(DROP_IN_PREFIX);
}

export function dropInLabel(title: string) {
  return title.trim().replace(/^(?:Drop-in ·(?:\s+|$))+/, "").trim();
}

export function dropInTitle(title: string) {
  const label = dropInLabel(title);
  if (!label) throw new Error("Give your drop-in a title.");
  if (label.length > DROP_IN_TITLE_LIMIT)
    throw new Error(`Keep the drop-in title under ${DROP_IN_TITLE_LIMIT + 1} characters.`);
  return DROP_IN_PREFIX + label;
}
