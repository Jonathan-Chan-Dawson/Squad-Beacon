# Notification handling

Client script: `src/platform/notifications.native.ts`, mounted by `app/_layout.tsx` after sign-in and profile loading. Handles foreground delivery, taps while running, and the last tap on cold start. Activity IDs open the Beacon on the Map. Typed chat and planning notices open the corresponding conversation or Responses & Invitations. New payloads bind taps to their intended account. Responses are deduplicated and cleared after handling. Web uses the no-op `src/platform/notifications.ts`.

Token permission/registration: `src/platform/device.native.ts` (`enablePush`), called explicitly from Profile. No permission prompt on launch.

Server delivery script: `supabase/functions/push-worker/index.ts`. Scheduled with `supabase/schedules.sql`. It sends the activity ID from the notice, respects existing audience checks and quiet hours, retries delivery, and removes invalid tokens. Apply `supabase/migrations/202609290001_simple_beacons.sql` before deploying the updated worker. Follow README environment setup for EAS, Supabase and WORKER_SECRET. Never put the worker secret in the app.

Smart notifications rollout

1. Apply `20261202150000_smart_notification_preferences.sql` and `20261202150100_grouped_notification_delivery.sql` in order, then deploy the existing push worker. Grouped delivery starts disabled and existing compatible delivery continues.
2. On the staging database, enable grouped delivery with `update private.notification_delivery_configuration set enabled=true where singleton;`. Verify grouped and muted chat, resolved planning actions, important Beacon changes, account switches, and quiet hours. Use the same toggle on the target database after staging and device checks. Setting it back to false restores legacy delivery.
3. On iOS and Android, test one push per chat burst, replacement of the prior tray notification, foreground chat suppression, and opening the correct destination. Web supports the in-app badges, preferences, unread state, and foreground presence.

Device check: enable notifications on a physical development build; invite a second account; tap once while running and once after closing the app. Confirm the correct beacon opens once. Try a revoked invitation: protected details must remain unavailable. Check quiet hours and denied permissions.

Contacts: `src/platform/contacts.native.ts` uses the Expo 57 Contact picker and opens an SMS draft for the chosen number. It never uploads the address book or sends automatically. Cancel and denied access leave username/link invitations available. Rebuild the native app after installing expo-contacts; app.json includes its permission plugin. This is an invitation flow, not phone-number account matching.
