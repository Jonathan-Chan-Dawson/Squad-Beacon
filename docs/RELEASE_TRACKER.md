# Squad Beacon release review

For the most recent local measurements, see [Follow-up for master](#follow-up-for-master). Use the [device checklist](DEVICE_ACCEPTANCE.md) for phone testing and the [store checklist](STORE_RELEASE.md) for submission.

Local checkout on master at 21eb685c, Node 24.19.0. The supplied Astra playbook was untracked at intake. No deployment, service activation, external messaging or purchases in this review. Older reports describe past builds.

## Priorities and boundaries

1. Keep the existing opt-in tour, map callouts, account gates, verified viewer checks and Expo Router entry points. Reuse the same recipe IDs, attention selectors, account store, guest capability checks and migration history.
2. Resolve ambiguous labels, template duplicates, overlapping discovery and commitment cards, and member sharing language. Keep direct friend invitations independent of Squads.
3. Compare the smallest phone with light and dark previews. Check stale location guidance against the foreground implementation. Treat server behavior and store compliance as separate release gates.

## Evidence

Source-only means an entry or handler was located. Local tests use fixtures and PGlite. Browser evidence covers the executed paths only. Physical-device and hosted acceptance require separate evidence.

## Phase log

1. **Architecture · improved.** App routes delegate to feature screens. Supabase transport, store and demo actions remain separate. Shared templates now own the ordered recipe list for the launcher, editor and map. Avoided moving platform siblings or deleting externally reachable routes. The local guest branch has one unique commit against 22 on master. No merge.
   Baseline 641/641 selected package tests using Node with tsx and two workers. 13/13 recipe and idea checks after consolidation. A first browser walk hit 11 harness failures including redirects and auth-only routes. They are not classified as product defects. A mechanical first pass indexed 60 app files including layouts and 2,592 event bindings across app, components and src. Local CSVs live in .expo/release-proof. The inventory does not prove those controls work.
2. **Visual foundation · improved.** Reviewed dark and light mobile layouts in .expo/overhaul-before and .expo/foundation-view. Verified the shared secondary button on the editor, profile and host overview. The shared Action now locks synchronous repeat taps and preserves its accessible name while busy. Full web export passed. Native keyboard, TalkBack and VoiceOver remain device checks.
3. **Map, home and creation · improved.** Retained the map preview and camera logic verified in 16 prior local browser scenarios. One template browser, distinct discovery vs idea actions, no sample guest draft and a shared title for the blank action. Filtered the current and Up Next IDs before slicing the discovery rows. Kept approved audience rules and handoff params. Map, creation, living activity and template selection 205/205. The 73 demo actions are fixture data. Changing the demo population is deferred to avoid invalidating crowded-map scenarios.
4. **Connected planning · improved.** Meeting time and reply deadlines are distinct. Guest links state participation rules, member links avoid sharing private details. Existing conversion, calendar, Plans, routines and response logic preserved. 95/95 focused tests. External delivery and verified-email redemption remain blocked pending hosted acceptance.
5. **Social · improved.** Empty chats offer editable starters only with a blank draft. Profile keeps Settings in the header. Corrected README and device tests for foreground Sonar and the eight-hour maximum age in 20261213000100_location_sharing.sql. Community roles, friend/list privacy, conversations, notifications and avatars retained. 94/94 focused checks. Physical GPS, battery and push delivery blocked without devices.
6. **Workspace · improved.** Tools now show paused history and fit one column at small effective widths. Removed the settings instruction for missing music links that members cannot edit. Kept the activity schedule, RSVP, arrival, chat, checklist, notes, focus, scores and Memories behind the existing module and role checks. 86/86 focused checks. Real media upload and recovery remain external checks.
7. **Navigation and control audit · improved, partial.** 60 route files and 2,588 candidate bindings indexed after changes. Replaced two inert action treatments with text, linked the hosting fallback to People and gave unavailable pages one clear exit. Preserved redirects. Typecheck and whitespace checks passed at intermediate checkpoints. Exhaustive role, dynamic menu, error, gesture and keyboard state coverage deferred. See evidence below.
8. **Performance and backend · improved.** Memoized personal selection and both discovery previews, capped de-duplication at three candidates per period, skipped anonymous and mismatched viewers. Kept snapshot and permission checks. Two workers cap local suite memory. Public Expo config verified offline. Added a foreground location service exclusion and aligned the stale ignored local Android manifest with the config. Verify the actual merged manifest and iOS usage strings before signing. No production changes. Hosted push, media, account deletion and release credentials blocked. Dependency follow-up remains in STORE_RELEASE.md.

9. **Release review · improved, external acceptance blocked.** Browser testing reproduced a protected Beacon link opening twice after demo sign-in. Delay the history check until the navigator attaches, cancel it on unmount and assert a single hero before testing Back. Guest availability tests now select local date parts. Cluster artwork and location tests reflect the current zoom tiers and the strict eight-hour boundary.

## Interaction ledger

The CSV index records source candidates including inherited callbacks. Each row below describes the expected contract for a family. Browser action traces only establish the paths and assertions exercised by their tests.

| Entry and actor | Handler or destination | State and recovery |
|---|---|---|
| Visitor, public discovery | VisitorInvitation, HomeIdeas, auth entry | Return intent after login, expired link returns to Beacons. No private snapshot. |
| Map viewer | MapScreen selection, cluster, idea callouts | Camera and selection stay local. Close to map, verify permission denial on device. |
| Member home | ActivitiesScreen, exploration, personal timeline | Snapshot selectors respect viewer. Retry fetch, Browse or Your Activity returns home. |
| Member creating | CreateHome to CreateScreen, planning composer or templates | Draft and request IDs protect retries. Back returns to source. Verify publication before invites. |
| Host or invited member | ParticipationButtons, ActivityDetailScreen | RSVP and approval by policy, feedback for failed actions. Return to Overview. |
| Participant | ActivityDetailTools, BeaconTools, Memories | Enabled and history states differ. Scores, checklist and notes use authorized actions. Timer local. All tools returns to picker. |
| Planner or recipient | PlanningComposer, results, responses, Plan editor, Calendar | Server deadline and finalized record govern decisions. Preserve draft and stop IDs on retry and back. |
| Host with guest capability | guestLinkKind and GuestShareSheet | Authorize link issuance server-side. Expiry and revocation deny access. Member fallback conveys no grant. Close to source. |
| Friend or group member | ChatBubbleList, ChatThread, GroupChatThread | Starter sets local draft. Send is explicit. Optimistic failure supports retry. Back to inbox. |
| Community viewer | Community directory, Network, Organization and Squad detail | Role-limited membership and settings. Back to directory. Check blocked and removed viewers separately. |
| Owner and public profile | ProfileExperience, library, settings and avatar editor | Visibility scoped by viewer. Save mutations, discard edits or return to collection. |
| Owner sharing location | ProfileSonarCard and foreground session | Explicit grants. Denial prevents updates. Stop and re-read each remaining grant. |
| Owner and shop | Mini Beacon and cosmetics, premium gates | Earned rewards and inventory scoped by account. Entitlements remain gated. Return to profile. |
| Signed-in account | Settings, safety, legal, deletion | Confirm destructive actions. Verify blocked users and deletion on authorized staging before release. |
| Invalid entry | +not-found, legacy redirects | Replace with Beacons. No write. |


## Coverage limits and release gates

- **Already implemented and retained.** Zoom-dependent map previews, status notes, direct friends and private lists, approval and capacity, routines, profile interests, avatar and shop customization, block and report controls, safety pages and deletion flow. No migration, billing, posting or moderation policy changes.
- **Completed locally.** The default suite passed 641/641. An additional 36 files returned 190/192 initially. Fixed stale Sonar and cluster expectations and reran the two files with 10/10 passing. These counts overlap the phase checks. Local invitation fixtures and PGlite covered 7/7 guest browser journeys including revoked access, approval, participation and claims.
- **Partial.** The offline mobile walk used a mix of demo, simulated signed-in and signed-out data. It blocked external requests. Tile quality and hosted content cannot be inferred. It captured 57 scenarios, including redirects and error states, and 17 menu variants. The scenario ID is a requested starting point. In particular, 31 opened a decision in Responses, 22 reached Browse through Your Activity and 3 used the Squads tab. Hidden navigation trees, repeated list items and offscreen controls can contribute to the counts. No document-level horizontal overflow was detected. Intentional one-line truncation still needs large-type review.
- **Deferred.** Exhaustive per-binding validation, all member/admin permutations, full-size text and assistive technology sweeps, interrupted native uploads, long-session performance, signed builds and live-device tests. No real purchases, external invites or hosted verification. Final store evidence is tracked in [store release](STORE_RELEASE.md) and [device acceptance](DEVICE_ACCEPTANCE.md).


## Final checks

- 51 distinct Playwright journeys passed across reruns, 337 recorded action steps. The final export passed 25/25 including every release-tagged scenario. Earlier runs exposed stale test entry points, selectors and a duplicate post-login history entry. No claim of 2,588 independent behavioral checks. The local .expo/release-review.zip includes the CSV ledger, journey trace summaries, measured samples and screenshots. In changes.png, each pair shows before on the left and after on the right.

- Typecheck, ESLint with zero warnings allowed, whitespace checks and Expo production web export passed. After the initial default suite, added a regression for scoring each card once. The focused rerun passed 102/102 including the regression. A seeded local comparison against HEAD returned the same diversity ordering in 500 cases.
- Local timing samples include browser scheduling and rendering. Fresh sign-in took about 1.7 seconds. Four simulated tab switches to Squads took 201–985 ms and returns to Beacons took 563–849 ms on the pre-ranking build. These are small samples on a shared machine. No native latency threshold was established.
- The mobile walkthrough captured tool drill-downs for People, Checklist, Scratchboard, Timer and Activity schedule. The map background was intentionally offline. The signed-in walkthrough and Playwright assertions use different fixtures. The browser matrix includes 320, 390 and 430 px mobile layouts, wide screens, light and dark themes, reduced motion and keyboard navigation.

- Browse profiling showed repeated ranking and context computation inside sorting and diversity comparisons. Computing once per candidate kept viewer checks snapshot-local. In a 390 × 844 Chrome demo with 11 mounted Save buttons, six alternating clicks on the same DOM button took a median 975 ms before and 600 ms after to reach two animation frames. All six state changes held after a further 600 ms. This is about 38% lower in these samples. Remaining latency is visible. Investigate shared snapshot consumers before scaling the beta.

## Readiness

| Scope | Verdict | Remaining gate |
|---|---|---|
| Demo | Ready for a guided local walkthrough | Heavy account latency and fictional data |
| Closed beta | Conditional | Signed builds and two-device acceptance |
| Guest links | Local fixtures passed, keep production gated | Staging domain, verified email, grant expiration and revocation |
| Public stores | Hold | Store checklist, advisory review, support URLs, privacy disclosures, deletion and safety verification |

## Manual checks

1. On an iPhone and a small Android phone, sign in through an invite. Check the keyboard, large text, Back and a denied location request. Verify the merged permissions.
2. With two accounts, plan with friends, approve a guest, stop sharing and revoke access. Verify the other account loses access. Retry a failed upload, add a Memory and repeat the plan.
3. In authorized staging, verify push, account switching, reporting, blocking and deletion. Check the public support and privacy pages before submitting signed builds.

## Follow-up for master

- Tap **Ideas** to generate a set of city suggestions. The same pins return when revisiting the area or reopening the app on this device. Close the preview to keep them, or tap **Clear ideas** to remove the batch. Move the map and generate again for another area. Pin names appear from zoom 9.
- Removed arbitrary grid and map-center suggestions. A city point represents an area. No venue, trail, surface or water boundary is verified. The planner still needs to choose a meeting spot.
- Bookmark feedback updates locally. A matching server confirmation can patch the saved collection without fetching the entire account. Failed saves revert. The browser regression uses a simulated delayed response, rejection and retry.
- Reduced repeated profile and membership checks in Chats. Responses now shares a clock across rows and defers the rest of long lists after the initial batch. The chat author name has a taller tap target.
- Typecheck, lint, 642 selected tests and 193 additional tests passed. The focused rerun passed 119 tests. The 49-case browser run passed, including persistence after dragging and reloading, guest and signed-in maps, and bookmark camera stability. Browser runs use local fixtures. Physical devices and production services remain outside this check.
- New final web export, 390 × 844 Chrome demo, 11 mounted Save buttons. Six alternating clicks measured 51, 24, 25, 38, 21 and 25 ms to two animation frames (median 25 ms, previous sample 600 ms). All six accessible states changed by the sample and held 1.3 seconds later. This tests local feedback only. Mini Beacon recorded a median 14 ms over 21 browser taps, with one 193 ms outlier.
- The earlier walkthrough covered 57 route scenarios and 84 captured states. It found three small map targets. Some heavy demo navigations took over a second under concurrent browser checks.

## Mobile review · December 25, 2026

The follow-up walkthrough captured 84 states with no document overflow. All 874 enabled controls reached by center hit-testing had labels. This does not exercise every action. The map follow-up checked the cluster count at 44 px and all three attribution links at 28 px, including OpenStreetMap above the raised Create control. Their centers were reachable at 320 and 390 px.

| Flow | Check | Browser coverage |
| --- | --- | --- |
| Sign-in and profile | A guest can browse or sign in. Failed saves retain the form. Duplicate taps submit once. | [Account entry](../tests/browser/accountEntry.spec.ts), [guest discovery](../tests/browser/guestDiscovery.spec.ts) |
| First visit | Dismissing the introduction leaves one empty schedule. Explore opens the directory. | [Account entry](../tests/browser/accountEntry.spec.ts) |
| Friends and chats | Enlarged text keeps the directory and planning actions reachable. Compose sits beside search. | [Your People](../tests/browser/yourPeople.spec.ts), [chat controls](../tests/browser/messagingHubPrompt1.spec.ts) |
| Map and editors | Edge taps open a cluster once. Cancel preserves the draft and original duration. | [Map clusters](../tests/browser/mapConstellations.spec.ts), [editor popups](../tests/browser/editorClarity.spec.ts) |

These checks used Chrome with demo or intercepted account data. The physical-device and staging checks above remain open.
