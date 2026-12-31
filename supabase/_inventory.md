Supabase database and functions

- `20261231004609_double_yes.sql` adds private friendship picks and the caller-scoped `double_yes` function. Deploy before enabling Double Yes for real accounts. A one-sided pick never enters another person's snapshot.

- 20261225080210_account_memory_paths.sql grants only the service role access to the memory path lookup used by functions/delete-account before Auth removal.

- `20261120205048_beacon_score.sql`: private award ledger, idempotent tap streams, and permission-scoped tier badge. Profile sync settles eligible post-launch rewards. Apply in order before using live Beacon Score.
- `20261122160000_beacon_note_score.sql`: daily note publication awards and deduplicated note reaction XP.
- `20261122160100_beacon_shop.sql`: earned Coin ledger, provisional catalog and atomic ownership unlocks. Purchases start disabled.
- `20261123230124_beacon_rewards_v3.sql`: additive level, quest, Mini Beacon and cosmetic rollout. It preserves existing ledger values, publishes authorized looks in the snapshot and leaves the existing `purchases_enabled` switch in place.
- `20261124192325_mini_beacon_starter_stage.sql`: grandfathers existing profiles and persists the ten rewarded taps that advance a new Mini Beacon from Stage 0 to Stage 1. Source-only until applied to the hosted backend.
- `20261125045731_mini_beacon_fast_response.sql`: adds the compact Mini Beacon wallet response and replayable tap receipts to the existing Rewards RPC.

- `20261117224032_guest_discovery_onboarding.sql`: explicit host opt-in for signed-out discovery, owner-only settings and bounded summary search/exact-ID lookup. Existing public publishing is still authenticated; guest publishing starts off and is deleted with the public preview. Source-only until separately applied to the hosted backend.

- templates/confirmation.html and templates/recovery.html: reviewed token-hash email templates using hosted Site URL. Copy into hosted Auth email settings only after the HTTPS confirmation route is deployed; source files do not change hosted configuration.

- `20261028193122_guest_beacon_foundation.sql`: Phase 5.1 verified guests, hashed/revocable sharing, canonical RSVP ownership/admission, narrow service-only guest RPCs and guest_sharing capability.
- `20261029000145_guest_planning_continuity.sql`: Phase 5.2 canonical guest planning ownership/tallies, safe decision/selected Plan/Status projections, authorized result navigation, moderation and transactional member claiming; guest_planning capability. Both migrations are source-only until explicitly applied to the selected hosted backend. Setup belongs in README.md.

- 20261026185923_onboarding_progress.sql: owner-only optional UI progress, first-profile eligibility trigger and one idempotent claim RPC. Existing accounts are not marked new. Requires preceding ordered migrations; source-only until separately deployed. Does not change the survey gate.

- `20261025203005_living_plans.sql`: undated Plans, stable independent stops, backfill, scoped server actions/RLS and the living_plans capability.
- `20261025204150_collaborative_plans.sql`: canonical decision-result association, independent tentative Plan membership, suggestion notices and authorized chat links; adds collaborative_plans capability.
- `20261026002202_repeatable_plans_calendar.sql`: private reviewed Routine sources, recurring single Beacons, original-occurrence deduplication and generated occurrence metadata; keeps the existing generator, runner and ledger and adds repeatable_plans capability. These migrations are source-only until explicitly deployed in order.

- config.toml: local Supabase configuration.
- migrations/: ordered schema, RLS, RPC, and data-contract changes. The timestamped SQL files are applied in order; do not edit or deploy applied migrations without an explicit migration plan.
- migrations/202610110004_ping_availability.sql: nullable Interested availability and availability-aware opt-in Auto-RSVP, integrated into the existing Ping actions without changing Vote/Draw resolution.
- migrations/202610110005_squad_icons.sql: persisted Squad icon metadata and an admin-only canonical update action; existing snapshot/RLS and decision actions are retained.
- functions/_shared/server.ts: shared edge-function server utilities.
- functions/delete-account/index.ts: account deletion function.
- functions/push-worker/index.ts: push delivery worker.
- functions/deno.json and deno.lock: edge-function runtime dependency manifest/lock.
- schedules.sql: database scheduler definitions.

No remote deployment is performed by local source changes.

- 20261101042355_sonar_unlimited_people.sql: removes Sonar's recipient-count ceiling while retaining accepted-friend validation, sharing expiry, owner scope and replay. Source-only pending hosted rollout.

- 202610140003_messaging_hub.sql: additive private DM read markers, canonical group read boundaries, and owner-validated private-list rename/protected deletion; source-only pending hosted rollout.

- 202610130001_status_emoji.sql through 202610130004_atomic_creation_invites.sql: local redesign extensions for finite persisted status emoji, atomic status mutation/history, bounded private-ledger Routine calendar projection and transactional selected invitations. Security-definer entry points keep empty search paths and scoped execute grants. Hosted deployment is pending target/authorization setup; no credentials or project link were available locally during audit.
- 202610140002_activity_history.sql: permission-scoped activity history RPC with capped keyset pages, host profile visibility, approved-going attendee checks, and unchanged shared snapshot. Source-only pending hosted rollout.

- 202610140004_community_profiles.sql: authenticated exact-ID community summaries using existing visibility predicates; no new tables or membership hierarchy. Hosted application is a separate rollout step.

- 20261026031141_beacon_invitation_recommendation.sql: removes the atomic Beacon recipient-count cap and raises only its invitation throttle to the approved 300/hour. Friendship, permissions, replay and the general action ceiling remain enforced. Source-only; hosted rollout pending.

- 20261104233043_premium_foundation.sql: private verified grants, serialized personal-template quotas, owner-scoped recurrence enforcement, expiry/downgrade pauses and authorized Premium snapshot projection. Source-only until separately deployed.

- 20261105052042_streamline_plan_routine_creation.sql: additive private Plan configurations, revision-checked transactional draft saving/selected publication, request replay, typed recurrence rules and authorized bounded routine_upcoming reads. Reuses canonical Beacon and Premium writers; local source only, hosted rollout separate.

- 20261107011114_premium_tools_checklists.sql: unlimited incremental Checklist reads, paid details/presets, Free Bring Items canonical writes, revision-safe task notices and push revalidation.
- 20261107012458_premium_beacon_tools.sql: private typed tool settings/presets, Journal metadata, authorized media-reference collections/Afterglow, Council extras, configured scoring and Plan team rotation.
- 20261107014652_squad_boost_lifecycle.sql: private atomic allocations, verified allowances, transfer waits, expiry-based non-extending grace, authorized projections and shared Routine eligibility. All three are source-only until separate hosted rollout; PGlite does not establish multi-connection locking.

- 20261115232046_beacon_expansion_planning.sql through 20261115234237_beacon_expansion_specialized.sql: additive Phase F settings, private attendee details/consent/round scores, reminders and capability projections; source-only pending ordered hosted rollout.

- 20261118000001_beacon_map_icons.sql and 20261118000002_beacon_topics.sql: host-controlled pin artwork, opt-in signed-in public icon projection, official-source topic assignment and account-scoped follows. Apply in order during a separate hosted rollout.
