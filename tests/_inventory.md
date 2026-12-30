Test map

- together.test.ts, doubleYes.database.test.ts and dropIn.test.ts: shared availability, private picks, friendship revocation and immediate-start Beacons. Browser coverage lives in midnightGlass.spec.ts and dropIn.spec.ts.

- beaconScore.database.test.ts: score privacy, tap retry and cross-device replay, and participation awards through ordered migrations. Browser identityStatus.spec.ts covers the ring, private score sheet and final tier.

- guestDiscovery.test.ts, guestDiscovery.database.test.ts and browser/guestDiscovery.spec.ts: existing Map/Beacons UI signed out, unchanged Create/tab controls, login gates, signed-in demo behavior, expiring public-only continuation, host opt-in, anonymous permissions and explicit joining after account setup. Included in the onboarding commands; database coverage uses ordered migrations in local PGlite.

- sonarSelection.test.ts and sonarRecipients.database.test.ts: uncapped Sonar recipients, start/save/extension, request replay, accepted-friend/block checks and sharing expiry through the ordered migrations.

- browser/authEmailLinks.spec.ts: canonical signup/reset/resend destinations, explicit confirmation with no prefetch exchange, cross-browser token-hash entry, recovery and expired-link handling. Uses playwright.auth.config.ts and the separate auth-email preview.
- browser/authConfirmationLayout.spec.ts: 320px/390px light/dark confirmation screenshots, focus, tap targets, horizontal fit and reduced-motion checks without consuming a token.

- accountEntry.test.ts and browser/accountEntry.spec.ts: shared required-profile readiness, all optional survey statuses, new-profile entry, invitation continuity, account/recovery callbacks, voluntary personalization and phone screenshots. Included in the onboarding test commands.

- onboarding.test.ts and onboarding.database.test.ts: explicit first-session evidence, state precedence, coherent demo fixtures, deterministic copy, confirmed success transitions and owner-scoped atomic progress claims through the ordered migration history.
- browser/onboarding.spec.ts: real-component demo scenarios, intercepted account progress/reload/failure journeys and phone screenshots. Uses playwright.onboarding.config.ts and the development export; see README.md.

- livingPlans.test.ts and livingPlans.database.test.ts: tentative Plans, stable ordering, role/revision/audience boundaries, canonical result linking, reviewed repeat sources, occurrence isolation and Calendar grouping. `npm run test:plans` includes related existing Plan, Routine, Calendar, Map-context and connected-planning suites.
- browser/livingPlans.spec.ts: durable in-session Plan reopening, linked Ping creation/return, phone-width timeline screenshots, and recurring Beacon creation/occurrence-versus-future editing.

- spaces.test.ts and spaces.database.test.ts: independent Space creation, invitations, membership revocation and private Squad boundaries.
- social.test.ts and social.database.test.ts: sanitized directory browsing, all-entity request/join flows, policy roles, independent parent membership, affiliations, Beacon associations, and safe conversion/grouping with source-history preservation.
- browser/squadsChatFirst.spec.ts: temporary search, compact Chats, Space creation/linking, permission-gated inbox-to-Squad Ping navigation, canonical response sharing and return paths.
- browser/chatHelpers.ts: opens a conversation through its row body while preserving avatar/name profile-preview behavior.

- *.test.ts: domain, aspiration, beacon controls/modules, focus timer, library, planning, plans, snapshot normalization, templates, paired-theme contrast and legacy preference migration, and widget unit coverage.
- profilePrivacy.test.ts: demo and projected-snapshot full-profile privacy helper coverage.
- personPreview.test.ts, squadProfile.test.ts: privacy-safe chat context, current/next Beacons, membership and pending decision selectors.
- communication.test.ts: canonical Squad chat Ping summaries, exact source-link eligibility, response-required state, and snapshot-safe People/inbox selectors.
- browser/chatProfilePreview.spec.ts: tappable DM/Squad headers, same-sheet Beacon previews, full profiles and scoped quick actions.
- browser/socialArchitecture.spec.ts: preview-first Space and Organization navigation, compact layouts, and social architecture acceptance journeys.
- moduleCollections.test.ts, beaconMediaTeams.test.ts: personal collections and media/team behavior.
- database.test.ts and planningThreads.database.test.ts: PGlite-backed migration/RLS/action coverage; database.test.ts applies the profile-privacy migration and validates profile/location/avatar privacy.
- organizations.test.ts and organizations.database.test.ts: organization domain and PGlite role, membership, group-chat, audience, profile-grant, and account-deletion coverage; both migration loaders include the additive organization migrations.
- planningDemo.test.ts: demo store planning action behavior.
- browser/: Playwright journeys in library.spec.ts (including waiting for save sheets to finish closing), pilot.spec.ts (including paired theme/appearance persistence and semantic accent plus selected-state assertions), and planning.spec.ts.
- fixtures/neighborhood.ts: reusable deterministic demo/test profiles and fixture data.
- mapClusters.test.ts and browser/mapClusters.spec.ts: pure screen-space grouping plus browser map cluster drill-in/dismissal coverage.
- mapFiltering.test.ts: shared discovery filters, date windows, joining eligibility and private meeting-place access.
- browser/mapRefinement.spec.ts: inline quick filters, advanced-sheet footer keyboard focus and background tab isolation, separate map controls, safe-area header and compact sharing control.
- browser/uiPolish.spec.ts: compact layouts, clear selections, and normal/reduced-motion press feedback.
- README.md: test setup and execution notes.

Tests should exercise product flows through public routes/actions and preserve existing suites when adding coverage.

- browser/themeRefinement.spec.ts: all seven families in Light/Dark across Settings, Map, Beacons, Create, Squads, Friends and Profile; input focus, preview persistence and live System appearance. themes/themeTokens tests cover legacy defaults, readable semantic/secondary roles and control outlines. identityStatus.spec.ts verifies the separate Beacons profile row, balanced avatar, note editing and retained My Activity divider.

- browser/unifiedPeople.spec.ts, browser/creationMobilePolish.spec.ts and browser/sonarPeople.spec.ts: staged invitation cancellation/Done, secondary list filters, inline list management, advisory large batches, canonical location route, keyboard selection, and responsive creation/Sonar screens. createHandoff and creationAtomic.database cover the 50-person recommendation and atomic 51-recipient publication.

- activityWorkspace.test.ts and browser/activityWorkspace.spec.ts: unfinished lifecycle selection, date-only presentation, request recovery/isolation, retained subtabs, creation handoffs, lost-reply replay, phone screenshots, dirty-edit protection, Beacon direct-entry/Chat Back fallback and Calendar/Plan return paths.
- guestSharing.test.ts, guestFoundation.database.test.ts, guestPlanning.database.test.ts and guestDatabase.ts: isolated guest server/security and complete ordered-history canonical RSVP/planning/Plan/Status/claiming integration. browser/guestInvitations.spec.ts, guestCanonical.spec.ts and guestPlanning.spec.ts cover browser-to-handler-to-database journeys. External Auth/email is substituted locally; hosted/native acceptance remains separate. Use playwright.guest.config.ts or test:guest scripts.

- refinementSelection.test.ts, refinementTiming.test.ts, creationPublicListing.test.ts and browser/refinement.spec.ts: full filtered selection limits, timezone/DST, frozen public-listing continuation, quiet Map, direct Inbox, staged composer/timing, category shortcuts and responsive screenshots.

- browser/activityConsistency.spec.ts: shared main-page widths and alignment at mobile/desktop sizes in both appearances, actual 75% Chrome page zoom, keyboard workspace tabs, bounded conversations and live personal-card RSVP confirmation/cancellation.

- browser/unifiedTabs.spec.ts: keyboard tab selection, retained chat search, filter selection and responsive navigation screenshots.

- beaconCardShortcuts.test.ts and browser/beaconShortcuts.spec.ts: viewer/module/location permissions, direct card actions, public privacy, map return and compact phone/desktop layouts.

- browser/beaconFilterMotion.spec.ts: actual Map/Browse centered Filters fade frames, reduced motion, stable position, Reset/Show actions and Escape dismissal.

- premium.test.ts, premium.database.test.ts and browser/premium.spec.ts: all demo tiers, quota boundaries/downgrades, verified-grant isolation, Routine ownership, scheduled generation, Premium navigation and responsive appearance. Run npm run test:premium; database coverage uses local PGlite.

- planEditor.test.ts, planEditorRepository.test.ts and planEditor.database.test.ts: staged save/publication, replay, private editor projections, revision checks, account/mode isolation, atomic storage and monthly rules. Run npm run test:plan-editor. browser/planEditor.spec.ts covers defined create/link choices, centered reordering, appearances and explicit publication; livingPlans/createFlow/activityWorkspace browser suites preserve existing creation/navigation assertions.

- premiumTools.test.ts and premiumTools.database.test.ts: all-tier configuration permissions, former Checklist ceilings, paging, reminder replay, private Journal/media authorization, private allocation writes, pooled shared access, transfer waits, grace and explicit Routine resume. Run npm run test:premium-tools; ordered history runs in PGlite.
- browser/premiumTools.spec.ts: compact Checklist details/downgrade continuity, Boost contribution/withdrawal and separated demo totals at narrow width in both appearances.

- beaconExpansion.test.ts, beaconExpansion.database.test.ts and browser/beaconExpansion.spec.ts cover Phase F agendas, prerequisites, hosting privacy, reminders, consent, round totals and workflow references. Run npm run test:beacon-expansion; database checks are local PGlite.

- browser/beaconRedesign.spec.ts covers readable tool selection, phone/desktop workspace navigation and saved schedule preservation on cancellation. Existing creationMobilePolish, beaconControls, beaconExpansion and premiumTools journeys cover affected flows.

- premiumPresentation.test.ts and inCommon.test.ts cover access provenance, capability support, Boost thresholds/grace and privacy-safe overlap. Browser frontend4a/communitySubscreens4a journeys cover labeled Premium entry and focused community rows; demoEntry.ts enters through the real guest/sign-in UI while retaining deep links.
