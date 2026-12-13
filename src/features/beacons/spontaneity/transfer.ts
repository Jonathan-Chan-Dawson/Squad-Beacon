export const categories = [
  "Fitness",
  "Study",
  "Gaming",
  "Creative",
  "Social",
  "Other",
] as const;
export type Category = (typeof categories)[number];
export type AdventureTransferV1 = {
  v: 1;
  kind: "beacon" | "ping" | "detour";
  title: string;
  description: string;
  minutes: number;
  category: Category;
};
export function decode(raw: unknown): AdventureTransferV1 | null {
  if (typeof raw !== "string" || raw.length > 4096) return null;
  try {
    const { v, kind, title, description, minutes, category } = JSON.parse(raw);
    if (
      v !== 1 ||
      !["beacon", "ping", "detour"].includes(kind) ||
      !categories.includes(category) ||
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 120 ||
      typeof description !== "string" ||
      description.length > 500 ||
      !Number.isInteger(minutes) ||
      minutes < 5 ||
      minutes > 1440
    )
      return null;
    return {
      v,
      kind,
      title: title.trim(),
      description: description.trim(),
      minutes,
      category,
    };
  } catch {
    return null;
  }
}
export function transferURL(data: AdventureTransferV1) {
  const scheme =
    data.kind === "detour" ? "detour://" : "squadbeacon://spontaneity";
  return scheme + "?adventure=" + encodeURIComponent(JSON.stringify(data));
}
