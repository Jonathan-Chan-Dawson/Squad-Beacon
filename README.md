# Squad Beacon

An Expo SDK 57 / TypeScript pilot for friends who want to turn intentions into shared activities.

## Explore the demo

Choose **Explore the demo** on the sign-in screen to try Squad Beacon with fictional friends in Chicago. Select any screenshot to open it at full size.

| Map | Beacons |
| :---: | :---: |
| Find activities near you. | See who’s free and what’s coming up. |
| [![Chicago map with nearby activities and friends](docs/screenshots/demo/map.png)](docs/screenshots/demo/map.png) | [![Friend availability cards and an upcoming pickup basketball game](docs/screenshots/demo/beacons.png)](docs/screenshots/demo/beacons.png) |
| **Squads** | **Profile** |
| Coordinate in group chats. | Share your availability and a status note. |
| [![Squad conversations and a Ping about a boxing session](docs/screenshots/demo/squads.png)](docs/screenshots/demo/squads.png) | [![Alex’s demo profile showing availability, status and upcoming activity](docs/screenshots/demo/profile.png)](docs/screenshots/demo/profile.png) |

## Run it

Use Node 24 and npm. For the Windows Android emulator, run commands in PowerShell from the Windows checkout so Metro and Android SDK tools run on the same host.

```sh
npm ci
npm start
```

### Android development startup

Use a fresh native build after updating `react-native-screens`. We pin 4.28.0 for the [Android startup race fix](https://github.com/software-mansion/react-native-screens/pull/4413). The Expo install exception applies only while the SDK recommends 4.26.x. Revisit it on the next SDK upgrade.

With a development build already installed and an emulator running (or a USB-debugging phone connected), run:

```sh
npm run start:android
```

This starts Metro on IPv4 localhost and opens the development build through ADB. IPv4 is selected explicitly because ADB forwards to `127.0.0.1`, while Windows may otherwise bind Metro only to IPv6 `::1`. Keep the terminal running. `npm run android` builds and installs the native app when needed; `start:android` reconnects an existing build without rebuilding it.

To check repeated cold starts, install the build on a test emulator. Run `node scripts/android-cold-start.cjs emulator-5554 release 10` for a standalone APK. For a development client, start Metro, forward its port, dismiss Expo's developer tutorial and replace `release` with the forwarded port (e.g. `8081`). Rebuild the client after adding native modules.

The check stops the app between runs and verifies a fresh process, both welcome actions and process stability. Append `member` to check session restoration with a signed-in test account that has at least one friend. Android display time measures the initial display, before the separate check for interactive controls. If a launch fails, the check also reports recent Android crashes and unresponsive processes.

On Windows, finish the build first. Run `./scripts/android-emulator.ps1` in PowerShell to boot a separate headless API 35 Google Play x86_64 test device on port 5574. It uses host graphics and a 720 × 1560 display. Install your test APK with `adb -s emulator-5574 install -r <apk-path>`. Let first-boot setup settle before timing launches. Use `adb -s emulator-5574 emu kill` to stop it. Its data persists under `%LOCALAPPDATA%\SquadBeacon\TestDevices`, so use test accounts only.

If Android's home screen or System UI freezes before the app launches, check `adb shell uptime`, `adb shell df -h /data`, and `adb logcat -b events -d -s am_anr`. The separate test device uses two cores and 2560 MB of memory to limit host contention. Keep the existing device and its data intact. Measure performance with builds stopped and confirm on physical hardware.

For a physical phone over Wi-Fi, or when Metro runs in WSL, use:

```sh
npm run start:tunnel
```

If Expo prompts to install `@expo/ngrok`, accept the installation. Open the new QR code/link in the Squad Beacon development build. Both devices need internet access for the tunnel.

`java.net.ConnectException` / `ECONNREFUSED` on port **8081** means the development build cannot reach Metro. Return to the development launcher and open the new server link instead of retrying a saved address such as `172.17.60.27:8081`. For localhost/USB connections, check `adb devices` and, if necessary, run `adb reverse tcp:8081 tcp:8081` from the same host as Metro. This error occurs before the app's map can load. See the [Expo CLI connection documentation](https://docs.expo.dev/more/expo-cli/#server-url).

To install an Android app that starts without Metro, build and install the preview APK:

```sh
npx eas-cli build --profile preview --platform android
```

Press **Explore the demo** to try the app without accounts or credentials. Demo people are fictional; changes last only for that demo session. Demo never uploads photos, sends push notifications, or shares device location.

For a browser preview:

```sh
npm run export:web
node scripts/serve-preview.cjs
```

Open http://127.0.0.1:4173. Web includes an interactive OpenStreetMap map. Native maps support street/satellite views and compass controls; the contacts picker runs on phones. Real phone testing needs an Expo development build, not just Expo Go.

## Account email configuration

Set this public, non-secret value in local `.env`, Vercel Production/Preview/Development environment settings, and the matching EAS build environment:

```dotenv
EXPO_PUBLIC_AUTH_ORIGIN=https://squad-beacon.vercel.app
```

Expo embeds public environment values into web/native builds. Changing a hosted environment value requires a new web deployment or native build/update. Email requests never infer this URL from localhost or a temporary preview. Missing or malformed configuration disables email sending with a configuration error; ordinary password sign-in remains available.

In the same hosted Supabase project used by the app:

1. Add the exact allowed redirects `https://squad-beacon.vercel.app/auth/confirm` and `https://squad-beacon.vercel.app/auth/confirm?type=recovery`. Preserve valid existing callbacks, including the HTTPS `/auth/callback` variants and installed-app `squadbeacon://auth/callback` variants.
2. Deploy the new confirmation route and configured origin before changing templates. Keep the explicit auth rewrites/headers in `vercel.json`; they serve matching exported HTML with no-store/no-referrer protection while preserving guest routes.
3. Set Auth **Site URL** to `https://squad-beacon.vercel.app`. When template editing is available, copy [confirmation.html](supabase/templates/confirmation.html) into **Confirm signup** and [recovery.html](supabase/templates/recovery.html) into **Reset password**. Both templates use `{{ .SiteURL }}`, so the domain is not duplicated in template HTML. Template files are rollout inputs; they are not automatically applied to hosted Supabase. The hosted Free project currently requires custom SMTP or a Pro upgrade to edit templates; the owner chose to retain the default sender for now, so these template changes are deferred.
4. Send fresh test emails and verify signup, a different browser, recovery, expired links, and resend. Old localhost links cannot be repaired; use **Resend confirmation email**. Disable email-provider click tracking if it rewrites authentication links.

The HTTPS page does not verify on load. **Confirm and continue** consumes the link once, protecting it from simple email-link prefetching. Token-hash emails work without the original tab's PKCE verifier. Legacy code links still require that verifier. Browser sessions remain tab-scoped; no session-storage redesign is included. See Supabase's [email-template guidance](https://supabase.com/docs/guides/auth/auth-email-templates) and [redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls).

Until the custom templates are enabled, default emails verify through Supabase before redirecting and retain the legacy PKCE requirement: finish the callback in the tab that requested the email. A different tab/browser may need ordinary sign-in after email confirmation. Password recovery requires the original verifier; request a new reset link from the tab you will use. The explicit page alone does not make default email links resistant to upstream prefetching or guarantee cross-browser sessions. Supabase's default sender is restricted to project-team addresses and has a low sending limit; see [default SMTP limitations](https://supabase.com/docs/guides/auth/auth-smtp).

### Changing the account-email domain

Bring the replacement HTTPS domain online with the auth routes first. Add its callback URLs to Supabase, update `EXPO_PUBLIC_AUTH_ORIGIN`, rebuild/redeploy, then update Supabase's **Site URL**. Retain the old domain/callbacks while previously sent links can still be valid. Changing the app environment variable alone does not change Supabase's hosted Site URL or allow list.

Future iOS Universal Links/Android App Links can use this same HTTPS route once real signing identities and domain-association files are available. Until those are verified, email links open the website; installed-app auto-opening is not claimed. See [email-link validation and rollout](docs/AUTH_EMAIL_LINKS_VALIDATION.md).

## Implemented pilot

- Four tabs: Map, Beacons (Now / Upcoming / Past), Squads, and Profile. A raised circular Create button sits in the center. Notifications stays in tab headers; Profile has a Settings gear.
- Plans schedule a set of beacons in an IANA timezone. Plans can be personal or shared with a squad; squad templates are member-readable and admin-managed.
- Quick creation with More options, reusable starter templates, an optional live preview, completed-plan repeat suggestions, and optional crew targets.
- One-tap In/Maybe/Out, host approval only when selected, status-to-beacon conversion, and real written memories on completed plans.
- Explicit contact-picker invitations via SMS draft; contacts are never uploaded.
- Separate activity mode and audience. Solo, Squad, and Invite-only activities; Interested, Going, approval requests, host invitations/removals, comments and reactions.
- Friends Now prioritizes explicitly free friends and private favorites. One favorite manager covers friends and squads; private lists remain sharing audiences.
- Personal templates, inline map RSVP/details/comments/participant chat, and accepted-friend messages. Goals and habits are removed from the UI; historical database tables remain for migration compatibility.
- Accepted friendships, exact username invitations, deep links and QR invitations, private friend lists, shared squads with owners/admins and explicit invitations.
- Verified email/password accounts, password recovery, age eligibility, private compressed avatars, report/block/delete flows, and restricted moderator reports/metrics.
- Temporary location sharing to selected accepted friends; up to four hours, only latest point, five-minute freshness, explicit stop.
- Supabase schema, RLS and transactional commands; generic realtime inbox notifications plus fresh authorized snapshots every 15 seconds.
- Durable push queue, retries, Expo ticket receipts, device-token cleanup, quiet hours, habit/activity reminders, SQL cleanup schedules.
- In-app privacy and community guidance, plus [public support, safety and account deletion pages](docs/STORE_RELEASE.md).

Premium, paid subscriptions, ads, points, stranger discovery, recurring events, calendar integration and challenges remain deferred as agreed. All pilot features are free.

Notification handling and native contacts setup: [docs/NOTIFICATIONS.md](docs/NOTIFICATIONS.md). Apply the `202609290001_simple_beacons.sql` migration and redeploy the push worker for crew targets, status conversion, and notification deep links. Apply `202610010001_plans_profile_survey.sql` to enable Plans, squad plan templates, aspiration links, and the profile survey in connected accounts. Apply `202610010002_beacon_modules.sql` for collaborative beacon checklists and shared notes; apply `202610010003_shared_libraries.sql` for revision-safe author note edits and private per-user library folders; apply `202610010004_planning_threads.sql` and `202610010005_beacon_controls.sql` for planning threads, capacity/role/arrival controls, tool switches, and persistent invitations. Apply `202610030001_profile_privacy.sql` to enable authenticated full-profile audiences and privacy-filtered profile/location/avatar access. Public preserves existing in-app relationship discovery; it does not make profiles internet-public. Custom profile access is the OR of selected people, current members of selected squads, and members of selected private lists. Profile privacy never grants GPS access; location still requires explicit sharing and remains subject to profile access. Folders organize a participant's view and never grant access to a beacon. Turning a tool off pauses new writes but keeps authorized history readable. An invitation remains separate from Going and survives I'm Out until the host removes it. Existing profiles are marked as survey-skipped; new accounts start pending. `npx supabase db push` applies pending migrations; no remote deployment is performed by this workspace task. Rebuild the native app for expo-contacts. Apply `202610140002_activity_history.sql` to enable authenticated permission-scoped activity history with cursor pagination; the shared snapshot remains unchanged.

## Connect a real backend

1. Create a Supabase project in your chosen US region. Copy `.env.example` to `.env`; set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never put a service-role key in the mobile app.
2. Install/use the Supabase CLI (`npx supabase`). Run `npx supabase login`, `npx supabase link --project-ref YOUR_REF`, then `npx supabase db push`. Apply all migrations in `supabase/migrations` before serving clients.
3. Require confirmed email, a minimum ten-character password, and production SMTP. Configure Resend with a verified sending domain in Supabase Auth. The default Supabase sender is not a production email service.
4. Set `EXPO_PUBLIC_AUTH_ORIGIN=https://squad-beacon.vercel.app` in the app build environment and follow [Account email configuration](#account-email-configuration). New email links use the configured HTTPS website on every platform. The legacy `/auth/callback` route continues to accept PKCE and signup/recovery links. Hosted Supabase settings and email templates must be aligned separately; editing local `supabase/config.toml` does not update the hosted project.
5. Deploy `delete-account` and `push-worker` with `npx supabase functions deploy FUNCTION_NAME`. Both verify requests inside their handlers: deletion validates the bearer token with Auth; the worker requires its secret header. Do not remove those checks when using `verify_jwt=false`.
6. Set server-only `WORKER_SECRET` to a cryptographically random secret. Configure `WEB_ORIGINS` as a comma-separated allowlist if using web account deletion. Optionally set `EXPO_ACCESS_TOKEN` when Expo enhanced push security is enabled. Supabase supplies the server URL/service-role environment values.
7. In Supabase Vault, create `beacon_worker_url` and `beacon_worker_secret`; the latter must match `WORKER_SECRET`. Run `supabase/schedules.sql` in the SQL editor to schedule minute-level delivery and independent cleanup. Monitor failed cron and function runs.
8. After an operator account finishes onboarding, appoint a moderator from the trusted SQL editor:
   `update private.accounts set moderator=true where id='OPERATOR_AUTH_USER_UUID';`
   The role is never editable by clients. The moderator’s Profile shows the safety inbox.
9. Review the [store release checklist](docs/STORE_RELEASE.md). Keep `EXPO_PUBLIC_SUPPORT_EMAIL` and the public pages in sync.

The existing Vercel project hosts the web build; see [account-email rollout evidence](docs/AUTH_EMAIL_LINKS_VALIDATION.md). Paid provider accounts, custom SMTP credentials and store listings require separate setup. Application deployments do not automatically apply database migrations.

## Mobile builds

Set `EXPO_PUBLIC_EAS_PROJECT_ID` after `eas init`. Default application identifiers are `com.squadbeacon.app`; change them before creating store records if that namespace is not yours.

For Android, enable **Maps SDK for Android** and set `GOOGLE_MAPS_ANDROID_API_KEY` in the EAS environment (or local `.env` for local builds). The maps plugin uses that value, falling back to the existing `android.config.googleMaps.apiKey` in `app.json`. Restrict the key to the application package and the correct development/Play signing certificate. Rebuild the native app after changing the key; restarting Metro alone does not update native map credentials. iOS uses Apple Maps.

```sh
npx eas-cli build --profile development --platform android
npx eas-cli build --profile development --platform ios
```

Test with physical iOS and Android phones. Push requires EAS project configuration and APNs/FCM credentials. Sonar updates only while the app is active with foreground permission and an explicit audience. Leaving the app pauses updates. An authorized recipient can still see the last point for up to eight hours, limited by the grant and session.

The project keeps Expo SDK 57. Relevant exact-version references:

- https://docs.expo.dev/versions/v57.0.0/sdk/map-view/
- https://docs.expo.dev/versions/v57.0.0/sdk/location/
- https://docs.expo.dev/versions/v57.0.0/sdk/task-manager/
- https://docs.expo.dev/versions/v57.0.0/sdk/notifications/
- https://docs.expo.dev/versions/v57.0.0/sdk/imagepicker/
- https://docs.expo.dev/versions/v57.0.0/sdk/imagemanipulator/

## Validation

```sh
npm run typecheck
npm run lint
npm test
npm run test:plans
npm run export:web
npx playwright install chromium
npm run test:e2e
```

After exporting web, run the mobile stress test in PowerShell. It intercepts the account snapshot locally. A fifth of the generated Beacons share one location so the test can open and search a large cluster before dragging and pinching the map.

```powershell
$env:SB_MEASURE_MAP = '1'
$env:SB_MAP_TOUCH = '1'
$env:SB_MAP_POINTS = '10000'
$env:SB_MAP_TILES = '1'
npx playwright test mapPerformance.spec.ts --workers 1
```

Unset `SB_MAP_TILES` to isolate rendering from tile traffic. Unset `SB_MAP_POINTS` for the ordinary demo. Compare runs at the same viewport and load. Browser frame timings do not measure native device latency.

The database tests execute the real migration SQL in embedded PostgreSQL (PGlite), using a small Auth/Storage schema harness. They verify RLS and transactional behavior, including direct API-equivalent unauthorized reads and writes. They do not replace hosted Supabase Auth, Storage HTTP, Realtime, Edge Function or phone testing.

Living Plans and reviewed Routine sources require the three ordered Plan migrations listed in [the backend inventory](supabase/_inventory.md). Client capabilities preserve the legacy experience until the corresponding backend changes are deployed. See [the Plan validation report](docs/PLANS_OVERHAUL_VALIDATION.md) for verification and rollout boundaries.

Browser tests exercise the demo’s Now/favorites, RSVP/chat, personal templates, Profile/Settings, Notifications, organizations and narrow-screen flows. On Windows they use installed Chrome; elsewhere they use Playwright Chromium.

For onboarding scenarios, run `npm run test:onboarding`, then `npm run build:onboarding-preview` followed by `npm run test:onboarding:browser`. For account-email confirmation, run `npm run build:auth-preview` and `npm run test:auth:browser`; its separate preview uses port 4189. This includes required-profile entry, optional personalization, callbacks, and Phase 4A scenarios. The development export exposes a demo-only lab; ordinary production exports exclude its controls. The default populated demo is preserved. Optional onboarding progress requires the additive migration listed in [the backend inventory](supabase/_inventory.md), but unavailable progress never blocks app entry. See [Phase 4A validation](docs/ONBOARDING_ENTRY_VALIDATION.md) for its rollout and [Phase 4B validation](docs/ONBOARDING_2_VALIDATION.md) for current entry behavior.

Signed-out visitors start on Map and use the same Beacons, Browse, Squads, Profile and Create screens. Private sections show a dismissible login card with a compact login button after dismissal. Account actions use the existing sign-in flow and return visitors to their selected destination. Demo mode starts as a signed-in sample account. Hosts must publish a public preview and enable **Visible without signing in** for signed-out discovery. Signing in returns to the Browse preview for explicit join confirmation. Eligible invitation links also support verified guest RSVP. The guest-discovery migration is listed in [the backend inventory](supabase/_inventory.md). `test:onboarding` and its browser companion include this coverage.

Beacon Score uses the ordered migration listed in the [backend inventory](supabase/_inventory.md). Live scores settle when Profile syncs. Exact totals and recent awards are private, and showing the tier badge is optional. Run `npx tsx --test tests/beaconScore.database.test.ts` for local reward, replay, and privacy coverage.

The installed dependency audit reports 15 moderate advisories (the same count reported before feature dependencies were added). Review the dependency audit before public release; no forced SDK upgrade was applied.

Type-check Edge Functions separately with Deno:
`deno check --config supabase/functions/deno.json supabase/functions/delete-account/index.ts supabase/functions/push-worker/index.ts`.

## Privacy and operational boundaries

- The server enforces permissions immediately. Previously fetched content cannot be recalled from a recipient’s device. Foreground clients replace snapshots every 15 seconds and on inbox updates, clear data after fetch errors, and clear protected memory on background/sign-out. Reopening a screen never grants server access.
- Meeting details live in a separate protected table. Approval-gated activities hide them until approval/invitation. Removed attendees have explicit exclusions even if they still match the general audience.
- Live location recipients must be accepted friends for all ages, a deliberately simple pilot default. No route history or durable offline coordinate queue exists. Expired/stopped sessions deny reads even if cleanup is delayed.
- Stopping while offline shuts down the device task; the existing server point may remain readable until its five-minute freshness window or session expiry. Reconnect to revoke server access.
- Private avatar bytes are fetched through authenticated storage downloads and kept only in component memory; the app does not create public URLs or long-lived signed URLs.
- Push payloads contain generic notification text, no coordinates, comment bodies or private goal text. Workers recheck access and quiet hours before dispatch. Delivery is at-least-once: a worker crash after Expo accepts a push can cause a duplicate push, although inbox actions and queue rows are deduplicated.
- Safety reports are retained for 90 days; deleted reporters are unlinked. Notices last 30 days; action deduplication records last seven days; coarse usage events last 90 days.
- Metrics store action categories and relational identifiers only. They contain no coordinates, birth dates, titles, or comment text. The moderator dashboard exposes aggregate activity and queue counts.
- The authorized snapshot API is intentionally sized for a small pilot. Before broader release, add pagination and incremental subscriptions, quantify database/egress use, add central crash reporting with content scrubbing, and verify provider-specific limits.
- No claim of legal compliance is made by the 16+ age gate. Complete the US youth/privacy and store review with the actual operator and distribution setup.

## Pilot and monetization

Recruit 5–10 existing friend groups (30–100 people) through your own approved channels. Watch whether groups repeatedly organize activities without prompting. Review invitation acceptance, repeat activity, weekly active squads, check-ins, reports, failed pushes, database size and egress.

Budget a small pilot at roughly $25–$75/month, excluding labor, store accounts, domains, taxes and overages. Start with Supabase Pro around $25/month and Expo free allowances; upgrade based on measured usage. Prices must be rechecked before purchase.

Keep making plans, chat, location controls, privacy and blocking free. Start with earned Coins. Once squads repeatedly organize plans, test BEACON+ at $3.99/month or $29.99/year for premium looks, advanced templates and host tools. Treat these prices as hypotheses. Add paid Coin packs only after store purchase verification, duplicate delivery protection, refund handling and balance recovery work on both platforms. Follow [Apple's purchase rules](https://developer.apple.com/app-store/review/guidelines/#in-app-purchase) and [Google Play's payments policy](https://support.google.com/googleplay/android-developer/answer/9858738).

### Expo Updates

The `phone` profile uses the live app environment and the isolated `v2-test` update channel. Preview and store builds listen to `preview` and `production` respectively. A Git push does not publish a native update.

Install a build containing `expo-updates` before testing delivery. Earlier APKs cannot receive updates. When a test release is authorized, use `eas update --channel v2-test --environment production --message "Describe the test"` from the intended commit. Check both the channel and [runtime fingerprint](https://docs.expo.dev/eas-update/runtime-versions/) before publishing. Open the app online, let the update download, then relaunch. Verify offline startup too. Native changes require a new compatible build.

### Shop and store checklist

1. Verify migration `20261225010000_cosmetic_collections` is present. It adds 20 themes across eight slots. The server flag `private.beacon_coin_policy.purchases_enabled` controls earned-Coin spending and Mini Beacon upgrades. It does not enable card payments. The shop opens after 20 rewarded taps.
2. Run `node --import tsx --test tests/beaconRewards.database.test.ts` and the mobile Shop test in `tests/browser/beaconRewards.spec.ts` against a fresh web export. Verify a purchase, equip, relaunch and account switch on real devices before release.
3. Replace the draft support page, publish privacy and [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) links, test reporting and blocking, and prepare reviewer access. Confirm production credentials, links, push, maps, and the app identifier in both stores.
4. Build using `eas build --platform all --profile production`. Send iOS to [TestFlight](https://docs.expo.dev/submit/ios/) and Android to [Play internal testing](https://docs.expo.dev/submit/android/). Check [closed testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465) for the Play account.
5. Complete store listings, screenshots, age ratings and privacy disclosures. Review feedback and crash reports before requesting production review.

Map workspace migration: apply `supabase/migrations/202609290002_map_workspace.sql` before using real-account templates, favorites, chat, availability, and extra profile fields. It is covered by local database acceptance tests; this change does not deploy the remote database.

## Playful neighborhood update

- Friends Now uses compact vertical status rows with direct stars, message/profile targets and Free/Starred filters. Demo Find Friends uses fictional profiles; no real accounts are created.
- Test fixture data lives in `tests/fixtures/neighborhood.ts`; test instructions live in `tests/README.md`.
- Tap your Profile avatar to style the built-in SVG character (216 combinations). Uploaded photos remain supported in Edit profile. Apply `202609290003_mini_avatars.sql` to persist choices for real accounts.
- Essential, Mint, Sunset, Midnight, Ocean, Berry and Sunflower each have light/dark versions, with Essential/Dark as the fresh-install default. Settings → Appearance saves the palette and Device/Light/Dark choice separately. Device follows system changes; legacy saved themes retain their former appearance.
- Map selection opens an inline RSVP tooltip positioned relative to the map coordinate. Details opens a separate translucent workspace with Overview, People, Comments and Chat. No native callout or modal is used for RSVP.

Avatar art is generated locally from a bounded numeric seed; this is an original simple illustration system, not a Snapchat/Bitmoji integration. Web map avatars are illustrated; private uploaded photos remain in app profile views. Live-location illustrations still respect permission and freshness checks. Theme transparency is a tinted overlay, not a native blur effect.

## Spaces, Organizations and Routines

Squads centers Chats and Communities. Search and chat filters appear only when requested. Actionable Pings sit above conversations with direct responses; Squad Pings jump to their source-linked card in Squad chat. Invitations and further decisions use a compact secondary sheet.

Spaces are independent lightweight homes for Squads. Create one with a name, then invite accepted friends and connect Squads you manage. Space invitations require acceptance. Space membership never enrolls people in a Squad or reveals private Squad links, rosters or chat. Organizations remain independent and provide the richer role hierarchy, invitations/bans, linked Squads and shared chat. Neither community membership nor profile access grants GPS sharing.

Apply `202610040006_spaces.sql` after the existing October 4 migrations to enable Spaces for connected accounts. Its RLS, action dispatcher and snapshot changes are covered locally; no hosted migration is applied automatically. Chat photo/GIF attachments and direct location messages are not offered until their storage and permission contracts exist.

The final social architecture adds independent discoverability, joining and invitation settings; shared community roles; authenticated paginated discovery; join-request review; and Organization → Space → Squad links. Community cards open a quick preview before the full profile. Public discovery returns safe summaries, never private chat, rosters, profile grants or coordinates.

Apply `202610040007_social_architecture.sql` after `202610040006_spaces.sql` for these connected-account contracts. Existing communities retain private/invite-only defaults. Organizing a Squad into a Space preserves the original Squad and its history; copying eligible members requires explicit confirmation. Grouping multiple Squads only adds links. Beacon community associations are separate metadata and never change audience access. This workspace does not apply remote migrations.

Apply `202610040001_organization_audience_type.sql` before `202610040002_organizations_group_chat.sql`, committing the enum migration before it is used. Apply `202610040003_plan_routines.sql` for independent Plan membership and recurring schedules. Routine generation reuses Plans rather than a second Beacon scheduler. See [the Plan inventory](src/features/plans/_inventory.md) for trusted runner setup. Local tests do not deploy these migrations or activate hosted automation.

Plans, Favorites and My templates shortcuts are confined to Activities → Past. Widget Studio is in Profile; native widgets require an iOS rebuild and do not run on Android/web/Expo Go. Quick Create reuses existing Beacon/Status/Plan editors. Outstanding acceptance and product gaps are tracked in [the refinement ledger](REMAINING_UI_CHANGES.md).


## Map discovery

Apply `202610110001_map_discovery.sql` and redeploy `places-search` for real-account public Beacons and city search. The preceding `202610100001_create_flow.sql` has corrected SQL delimiters; the database discovery test applies the entire migration chain.

Hosts explicitly publish a public preview from the existing Beacon settings, entering a city or general area. Discovery exposes a limited summary and coordinates rounded to two decimal places. Joining respects approval, blocks, exclusions and strict capacity, and does not join a Squad. Organization-audience and invite-only Beacons cannot be published. Exact meeting details remain behind the existing Beacon access rules.

Android keeps Google Places. Web and iOS use [Photon's OpenStreetMap search API](https://github.com/komoot/photon/blob/master/docs/api-v1.md), through the same authenticated, rate-limited `places-search` function. Only explicit typed searches are sent. Optionally set `PHOTON_API_URL` on the function to an HTTPS Photon instance; the default public server has [usage and availability limits](https://github.com/komoot/photon#demo-server). Demo city searches stay offline.

## Place context (Pulse)

Apply `202610110002_place_knowledge.sql` after the existing migrations for connected accounts. The existing place preview now combines live conditions, short useful tips and temporary activity interest. No new markers, feeds or tabs are added. Courts and fields offer reporting choices appropriate to their type.

Tips are limited to 180 characters, one per author per place. Helpful endorsements are idempotent. Other people can confirm accuracy once every 30 days; unconfirmed tips disappear after 90 days. Three reports hide a tip globally; three outdated votes hide it when they outnumber recent accuracy confirmations. Reporting also hides the tip immediately for that viewer. Blocks apply to tips and interest aggregates.

Activity interest is an explicit, two-hour opt-in, limited to one area/activity per person. The server stores only a coarse 0.02-degree area cell for interest. A place shows a signal only when at least five other people are interested in a relevant activity in that cell. Responses contain no participant identities, coordinates or counts. Create Beacon retains the selected venue; Ping People opens the existing composer with a place question and explicit audience selection. It does not message anonymous interested people.

Reads exclude expired information immediately. The existing service-role `cleanup_pulse_reports()` also removes expired interest, stale tips and old rate-limit events when run by the existing cleanup scheduler. Demo examples remain offline. This workspace does not apply remote migrations or configure hosted automation.

## Guest invitations (SB Connections)

Phases 5.1 and 5.2 are implemented in source, with sharing disabled until configured and accepted on the selected hosted backend. Guests use the canonical RSVP/planning records, not a separate planning engine. Sharing requires the backend `guest_sharing`/`guest_planning` capability and configured HTTPS guest origin. See [the feature inventory, contracts and verification boundaries](docs/SB_CONNECTIONS_VALIDATION.md).

Keep `SB_GUEST_ENABLED` absent or `false` in production until hosted acceptance passes. Apply the complete ordered migration history to the selected backend, including `20261129190000_guest_link_continuity.sql` and `20261129190001_planning_time_order.sql`. Configure Vercel server-only `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, a cryptographically random `SB_GUEST_RATE_SECRET`, and the exact HTTPS `SB_PUBLIC_ORIGIN`. Set `EXPO_PUBLIC_GUEST_ORIGIN` to that same origin at client build time, since browser management and member claiming operate on the invitation origin. Release additive schema first, server contracts second, and capability-enabled clients last.

Guest links now stay the same when organizers save access settings. The server uses a key derived from `SB_GUEST_RATE_SECRET` to recover new invitation addresses. Hash-only links and links whose recovery key has been rotated remain valid for people who already have the address. Organizers can explicitly replace those links if they need a new shareable address.

Guest verification requires production Supabase SMTP and a passwordless email template displaying `{{ .Token }}`. Preserve existing signup/recovery templates and callback configuration. Test actual delivery, invalid/expired codes, returning sessions and logout. Tokens must not appear in application logs. Apply reviewed additive schema before server activation, and publish capability-enabled clients last.

On an isolated preview, set `SB_GUEST_ENABLED=true` and verify `/g/<token>`, `/g/<token>/calendar.ics`, `/g/<token>/card.png`, `/g/<token>/flyer.svg`, `/api/guest` and existing Expo routes. Preserve guest/association rewrites ahead of the Expo catch-all and the function's bundled browser client/font files in `vercel.json`. Verify real email, new/returning guests, organizer approval/removal, last-seat concurrency on PostgreSQL, decisions/deadlines, selected Plan privacy and dual-session member claiming. Then enable production. Disabling the switch stops access without deleting responses. Calendar handoffs are manual; downloaded flyers and cached social previews cannot be recalled.

Native association setup: set the actual `APPLE_TEAM_ID` (10 uppercase letters/digits) and comma-separated `ANDROID_APP_LINK_FINGERPRINTS` (SHA-256 signing-certificate fingerprints) in both build and server environments, with matching guest origins. `app.config.ts` conditionally configures associated domains/verified intent filters; the guest handler serves `/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json` for `com.squadbeacon.app` and `/g/*`. Missing/invalid credentials leave associations disabled. Verify HTTP 200 JSON without authentication or redirects on the invitation domain, rebuild signed apps (also needed for `expo-clipboard`), and test installed-app/browser fallback on iOS and Android. The native `/g/[token]` receiver preserves the invitation and opens the focused guest browser. No domain/signing credentials have been fabricated or deployed.

Focused checks: `npm run test:guest`. Browser checks: `npm run test:guest:browser`. Canonical browser journeys use the real ordered-history PGlite database with external Auth/email substituted; hosted Auth, multi-connection PostgreSQL and native-device acceptance remain separate.

### Premium foundation

Profile → Settings → Premium shows Free, BEACON+ and proposed Pro benefits and personal template usage. Purchases and billing management are not implemented. Demo-only Free/Plus/Pro controls in Premium and Settings → Demo Controls share one in-memory demo selection; leaving or restarting the demo resets it to Free. The Premium tools and Squad Boost capabilities below extend this foundation when their migrations are deployed.

Apply the ordered migrations through `20261104233043_premium_foundation.sql` to enable hosted enforcement. Existing migration history must remain intact. Real paid access is resolved only from non-revoked, unexpired grants in `private.premium_grants`, written by a trusted integration/service role after verification; no client grant-write endpoint exists. Never use client metadata or demo controls to grant production access. On older backends the UI reports enforcement unavailable and preserves existing actions.

`npm run test:premium` covers the local catalog, demo reducer, and ordered-history database enforcement. `tests/browser/premium.spec.ts` covers the management UI and draft return flow. Local PGlite/browser checks do not establish hosted or native-device acceptance. See the [database inventory](supabase/_inventory.md) for migration navigation.

### Plan drafts and inline recurrence

Apply the complete ordered migration history through `20261105052042_streamline_plan_routine_creation.sql` after the Premium foundation migration. The `plan_editor` and `recurrence_v2` snapshot capabilities activate full-page draft editing, transactional selected Beacon publication and daily/weekly/monthly rules; older backends retain their supported editor. Draft saving sends no invitations or new published Beacons. Existing linked Beacons keep their own timing and participation. Monthly repeats retain the original calendar day, clamping only shorter months.

Run `npm run test:plan-editor`, `npm run test:plans`, and `npm run test:premium`; browser coverage is in the [test inventory](tests/_inventory.md). Local ordered-history PGlite and browser verification do not deploy migrations or establish hosted/native acceptance.

### Premium tools and Squad Boosts

Apply the complete ordered history through `20261107014652_squad_boost_lifecycle.sql`. The three additive tools migrations expose `premium_tools`, `advanced_beacon_tools`, and `squad_boosts` capabilities; partial/older backends keep supported Free actions and do not advertise unavailable advanced tools. No client may write verified grants or allocation lifecycle fields directly.

Checklist items and sections have no subscription count ceiling. Snapshots include the first 200 rows of each kind per Beacon; authorized cursor reads load subsequent rows in bounded pages. New assignments, deadlines, task reminders, saved Lists and Library organization require Plus. Existing content, completion, clearing settings and cleanup survive a downgrade. Standard countdown durations, Bring Items and ordinary single-Beacon recurrence remain Free. Task reminders reuse the existing trusted Routine runner and notice/push queue; the push claim validates current task revision and access again before delivery. Enable and verify the trusted runner and push delivery separately on the hosted deployment.

Premium tools expand inside existing Beacon modules. Focus sessions persist locally by account, demo session and Beacon using absolute deadlines; they are not synchronized group timers. Journal formatting has a plain-text fallback and accepts only safe HTTPS links. Memory collections and Afterglow store references and recheck each source on authorized reads. Presets store configuration, never participation or responses. Private Journal/Library features always require personal access.

Squad Overview → Boost Squad manages personal contributions. Included allowance is Free 0, Plus 2 and Pro 5; a Squad accepts up to five contributions. Two unlock shared Plus tools and four unlock Pro. Withdrawal or loss starts a non-extending 72-hour tier grace and a 72-hour slot transfer wait. Expiry uses the verified grant timestamp. Restricted Routines pause after grace and require explicit resume without backfilling. Demo totals and grace-expiry controls are simulations, independent of the personal allocation ledger; manual allocation returns that Squad to its ledger.

Run `npm run test:premium-tools`, `npm run test:premium`, `npm run test:plans`, typecheck and lint. Focused browser journeys are `tests/browser/premiumTools.spec.ts`; see [tests/_inventory.md](tests/_inventory.md). Ordered-history PGlite proves local SQL behavior, not multi-connection PostgreSQL locking: exercise simultaneous contribution, membership-removal and expiry transactions against an isolated PostgreSQL instance before hosted rollout. Hosted migrations, runner activation, actual push delivery and native-device acceptance remain separate steps.

Phase F in-Beacon expansion: run `npm run test:beacon-expansion`; see [the implementation and validation report](docs/SB_BEACON_PLUS_2_VALIDATION_2026-11-15.md) for capabilities, migrations and release checks.
