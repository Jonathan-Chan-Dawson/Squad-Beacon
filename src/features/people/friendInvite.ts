import { authOrigin } from "../auth/accountEntry";

export function friendInviteUrl(
  username: string,
  configured = process.env.EXPO_PUBLIC_AUTH_ORIGIN,
) {
  const path = "invite?username=" + encodeURIComponent(username);
  try {
    return authOrigin(configured) + "/" + path;
  } catch {
    // Older builds without a public website can still open installed apps.
    return "squadbeacon://" + path;
  }
}

export function friendInviteMessage(username: string) {
  return `Add me on Squad Beacon by username @${username} or open this invitation:\n${friendInviteUrl(username)}`;
}
