import type { SocialFriend } from "./socialFriends";

// Only an explicit, bounded availability is a time range. A free status
// without an end is useful now, but cannot promise the rest of the evening.
type Availability = Pick<SocialFriend, "availability" | "availabilityDetail" | "until">;

export function sharedWindow(friends: Availability[], now: number) {
  if (!friends.length) return null;
  let end = Infinity;
  let open = false;
  for (const friend of friends) {
    if (friend.availability !== "available" && friend.availability !== "ending-soon") return null;
    const detail = friend.availabilityDetail;
    if (detail?.status === "busy") return null;
    if (detail?.indefinite || (!detail && !friend.until)) {
      open = true;
      continue;
    }
    const until = detail?.end ?? Date.parse(friend.until ?? "");
    if (!Number.isFinite(until) || until <= now) return null;
    end = Math.min(end, until);
  }
  return { until: open ? null : end };
}
