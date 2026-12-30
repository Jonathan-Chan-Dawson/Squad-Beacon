Expo Router map

- double-yes.tsx and overlap.tsx: friend planning screens with optional friendId. drop-in.tsx opens the immediate-start Beacon editor.

- friends.tsx: full-screen Friends browsing, status details, and shared planning selections.

- responses.tsx: full-screen Responses & Invitations inbox, reusing the existing planning and social records.

- space/[id].tsx: independent Space overview, people and privacy-preserving Squad links.

- _layout.tsx, +html.tsx, +not-found.tsx: root app shell, web HTML wrapper, and fallback route.
- auth/sign-in.tsx: explicit account entry and required-profile completion; discover/[id].tsx: sanitized public Beacon continuation. The root keeps navigation mounted while gating each private screen, so guests can navigate without mounting personal implementations.
- auth/confirm.tsx: explicit, non-consuming-on-load email confirmation around the shared auth link service. auth/callback.tsx retains legacy PKCE/signup/recovery links.
- (tabs)/: persistent Map, Beacons, Squads, and Profile tabs; screen implementations live in src/features.
- activity/[id].tsx, create.tsx: thin exports of the feature-owned ActivityDetailScreen and CreateScreen; route paths and parameters stay stable.
- councils.tsx and council/[id].tsx: Pings & Councils routes backed by src/features/planning.
- squad-chat/[id].tsx and squad/[id].tsx: Squad conversation with a tappable info header, canonical inline Ping deep-focus, a composer action sheet, and the full Overview/Members/Activity/Settings profile.
- plan/[id].tsx: saved Plan detail and editing. For the Plans list see Your Activity below.
- library.tsx: shared library route backed by src/features/library.
- settings.tsx: actual account settings route, including profile visibility controls.
- auth/callback.tsx, find-friends.tsx, invite.tsx, location.tsx, messages/[id].tsx, person/[id].tsx: account, people, location, and messaging routes.
- help.tsx, legal.tsx, moderation.tsx, widgets.tsx: help, policy, moderation, and widget routes.
- modal.tsx: modal route.

Keep route paths stable; move reusable screens and feature logic into src/features rather than growing route files.

- g/[token].tsx: public invitation receiver with browser fallback. share.tsx and guest-claim.tsx: protected host-sharing and explicit member-claim entrypoints; preserve invitation/target parameters through sign-in.

- activity/[id]/chat.tsx: dedicated permission-gated Beacon chat route around the existing ChatThread; native Overview and tool actions use this screen.

- activity-note.tsx and activity-created.tsx: shared Activity Note editor/history route and post-publication optional linking without republishing.

- your-activity.tsx, plans.tsx and calendar.tsx render the same Your Activity workspace with compatible default subtabs and retained incoming parameters; Browse Beacons is separate from this personal workspace.

- beacon-templates.tsx: full-screen Beacon template browsing and existing creation-editor handoff.
- spontaneity.tsx: full-screen Side Quest generator with existing Beacon and Ping editor handoffs.

- settings/premium.tsx: Premium comparison, current entitlement and usage; demo-only tier switching. No billing integration.

- plan-editor.tsx: full-page new Plan editor; saved organizer Plans reuse it through plan/[id]. Old creation intent parameters are forwarded without changing Your Activity tabs.

- squad-boosts.tsx: focused authorized Squad Boost management and demo simulation route; no bottom navigation entry.
