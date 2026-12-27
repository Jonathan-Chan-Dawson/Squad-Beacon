# Squad Beacon | Release playbook for Astra
25 December 2026 • Expo / React Native, Expo Router, Supabase, Vercel • Pilot before wider release

## Paste this into Astra with this file attached

Work in the existing Squad-Beacon checkout. You are responsible for a phone-first release pass, from audit through targeted implementation and proof. Keep the strongest existing screens. The outcome is that a student can turn “anyone free?” into one real activity with chosen friends, someone can respond from a link where authorized, and the group can meet, remember and repeat. A Squad is optional. Don’t make a casual hangout feel like event administration.

Start with git status, branch, HEAD and local changes. Follow AGENTS.md and _inventory.md. Inspect local Astra plans and changes before relying on master or dated reports. Reconcile this brief against current behavior. For every request choose keep, fix, merge entry points, hide behind a capability, defer or blocked, with evidence and file owner. Do not give existing work a second implementation. Use one focused pass at a time and reuse the route, selector, action, component, demo and permission contracts. Don’t scan generated files, split giant files for cosmetics or rewrite the app.

First produce a short prioritized difference report and a living route/control ledger. Then proceed locally with the highest-value verified fixes, in the order below. Use real rendered screens before changing shared UI. Capture baseline, revise one representative flow, compare, then apply the proven pattern where appropriate. If a finding depends on unavailable devices, credentials or hosted setup, record it as blocked and continue independent work. No production changes, deployments, remote migrations, switches, real invitations, purchases, merging or pushing. Preserve uncommitted work.

Do not stop after polishing four tabs. Trace every route including hidden routes, redirects, embedded tool workspaces, sheets, menus, alerts, permission branches, disabled actions, browser invitations and notification entry points. For each visible action establish what tapping it does, whether the viewer is entitled, pending/error/retry behavior, what persists, and where Back returns. Fix any dead end you can reproduce safely. Do not assert full coverage by counting screenshots, tests or generated routes.

Deliver a concise changelog, before/after evidence, exact tests and failures, updated ledger with untested branches and a separate verdict for demo, closed pilot, guest links and store submission. End with the three highest-value manual tests Jonathan can run. If a check was skipped, state why.

## Why these priorities

Inputs reviewed: prior Squad Beacon discussions through December, the October 2 UI/UX execution blueprint, remote master documentation and selected source, plus the public Vercel web tour and fictional demo. No access to unpublished Astra work in the owner's local checkout. This is an implementation brief and verification matrix, not a certification of every existing control.

| Evidence | Decision |
|---|---|
| A signed-out Study together tap opened authentication. Explore the demo restored the Study template. | Preserve intent restoration. Test real signup, cancellation, expired sessions and fresh browser redirects separately. |
| The public tour opened a broad Chicago-area map with suggested activities, including places far apart. | Clearly separate hostable ideas and actual meetups. Explain demo geography. Never imply a suggested pin is a waiting group or that the device was located. |
| Create exposed New Beacon, Ping, Vote, Draw, Plan, Note, Surprise, a sample draft, template search and preview actions. Two template-browsing labels appeared. | Lead with creating a Beacon and one alternative for undecided groups. Move fictional drafts to the tour. Compare “See all templates” and “Browse All” destinations before merging. |
| CreateHome.tsx exposes “Surprise” visually and “I'm Bored, open Spontaneity Machine” for assistive tech. Editor has “Surprise Me”. | Use “Surprise me” for idea generation. Use “Find a Beacon” or “Pick one nearby” for actual discovery. Voice labels start with visible labels. |
| Beacons demo showed 73 pending actions and a featured basketball activity also in Coming Up. A hosted card exposed React, Comments, Open Beacon, Chat, Tools, Save and overflow. | Audit counts by ID, remove duplicate appearances within one home feed, make realistic demo fixtures the default and move stress density into a test scenario. Keep real counts honest. |
| Profile offered Settings and Privacy & settings. Squads exposed BEACON+ alongside Calendar and Notifications. | Check destinations, consolidate redundant shortcuts and make premium secondary to the current task. Preserve discoverability of safety actions. |
| app.config.ts disables background location. src/shared/locationSharing.ts needs an active foreground session for publishing and has an eight-hour unavailable label. Older device guidance asks for background tracking and a five-minute cutoff. | Reconcile docs, server expiry, cache and UI before shipping. Never imply a stale point is live. Do not turn on background tracking to satisfy an old checklist. |
| ActivityDetailScreen.tsx branches on guest capabilities and origin, otherwise can share an activity URL. A separate dot/guest-invite-link branch exists. | Inspect the branch diff without merging. Separate member-only navigation from a genuine external invitation, including in native share copy. |
| Dated mobile, premium and guest reports describe local work. | Check live configuration independently. Do not infer missing or deployed from a dated report. The suggested pilot is free core coordination. Preserve entitlements and leave unverified billing out. |

## A single everyday example

Maya wants to study at the library with three friends. She taps the place, chooses Study, Tomorrow 4 PM and the three names. She sees who can see it and who will get a notification. She publishes once. Alex gets an invitation, replies and sees Directions only when permitted. Sam votes on a time from a mobile link if the host started without a time. Host finalizes once. A change to the room reaches everyone authorized. After the session, Sam chooses whether to share a memory. Repeat opens an editable draft for next week with a fresh date and reviewed audience.

Use three more fixtures. Pickup basketball needs two more players with one last capacity slot contested later. A virtual game night crosses midnight and time zones. A private spontaneous coffee has no Squad and no location permission. Include a zero-friend user, a member with one friend and a heavy organizer. Keep fictional people unmistakably in demo mode.

## Product language and action rules

| User intent | Visible label | Result and boundary |
|---|---|---|
| I’m free | Availability + until time | Explicit status with audience and expiration. No automatic location sharing. |
| Tell friends what I’m doing | Activity note | Personal update, no implicit invitations. Turn into a Ping or Beacon with review. |
| Who’s interested? | Ping | Interested / Maybe / Pass, editable while open. Interest alone never commits attendance. |
| When are we free? | Find a time | Yes / Maybe / No per slot and None work when supported. Changes need reconfirmation as appropriate. |
| Which activity? | Vote | Label one choice vs multiple. Show deadline, tie handling, and host’s next action. |
| Let chance choose | Random draw | Eligible options only. Persist result. Viewing never rerolls. |
| We have a plan | Beacon | An actual activity with its own joining rules and time. |
| Several stops together | Plan | A sequence of Beacons. Show group membership separately from attendance at each stop. |
| Repeat on a schedule | Routine | Recurrence with next run, time zone, pause and end. |
| Find people | Squads / communities | Chat-first Squads, larger Organizations and Networks. Internal space = Organization, organization = Network. Do not rename stored identifiers. |

Treat a Ping, time poll and vote as ways to reach one destination. Never make all three mandatory. Retain newer terminology and layouts over historical Now/Upcoming/Past tab proposals. Reserve “Activity schedule” for the stages inside a Beacon. Use “Your activity” consistently for the personal workspace. Keep one public name for each action across tabs, screen readers, notifications, dialog titles and Help.

## Render and audit protocol

1. Inventory actual app routes, feature-owned screens, conditional trees and platform siblings. Include deep links with no inbound import, alerts and buttons inside list rows. Trace each call to a terminal state. A grep list is only a starting point.
2. Log one line per interaction: route and entry context | role | control and accessible name | precondition | handler and data owner | expected result | cancel/back destination | failure path | test/evidence | disposition. Group repeated row controls only when behavior is identical. Inventory hidden branches separately.
3. Prove a representative fixture on small and regular phones in both themes, plus large text, touch, keyboard, reduced motion and screen reader. Suggested web widths 320, 390, 430, 768 and 1440. Native acceptance requires native builds. Photos must hide private test data and tokens.
4. Do not create a second tracker if one already exists. Update stale entries with dates and evidence. Flag missing capabilities without assuming a production defect. Assign one of observed, source-only, verified local, verified hosted, verified device, blocked, deferred to each item.

## Visual direction

Use the best existing theme as baseline. The distinctive motif is an illuminated signal on an expressive map. Keep content surfaces calmer than markers. Reserve the strongest accent for the current action or active selection. Distinguish a real Beacon, a proposal, a suggested idea and a person through shape and text even in grayscale. No continuous pulsing across the map. Use a brief ring on a deliberate selection or confirmed publish with a reduced-motion equivalent.

Start with existing tokens near 16 logical units for screen inset, 12 between related rows, 20–24 between sections, 16–17 body, 13–14 metadata, 22–26 page title. Scale for accessibility. Target 44 pt on iOS and 48 dp on Android, including overflow, close, clear, calendar arrows and marker alternatives. Enlarge hit areas without overlap. Test large fonts before shortening labels. Use safe-area-aware sticky footers for forms, no floating control over the last row. No icon-only mystery action, stacked sheets or nested press targets that trigger a parent action too.

### Three example first views, not additional screens

    BEACONS                                Calendar   Inbox
    2 invitations need a reply                         ›
    Next · Today 4–5 PM
    Study together                        [Open Beacon]
    Library · 3 going
    Your people                                 See all
    Maya · Free until 6                 Leo · In a Beacon
    Nearby                                     View map

    NEW BEACON                               Save draft
    Study together                                    ›
    Today · 4–5 PM                                    ›
    Library · In person                               ›
    Invite only · Maya, Leo +1                        ›
    More options · Chat, Timer                        ›
    Only invited people can see this.
    Preview                             [Create Beacon]

    STUDY TOGETHER                            Share   ⋯
    Today · 4–5 PM · Hosted by Maya
    Library · Room 2B                   [Directions]
    You're going · 3 going               Change RSVP
    Overview     People     Tools     Chat
    Next step · Bring your notes
    [Open checklist]

These are illustrative data and layouts. If a meeting is private, replace the destination with the allowed area and explanation. If the user hasn't joined, prioritize the RSVP instead of directions. If nothing needs a reply, remove the row. On a busy day show the live commitment first.

## Screen and button matrix

This is proposed behavior. Reconcile against the checkout. Retain working equivalents and avoid adding speculative buttons. Each row covers a family of states, not necessarily a new route. Brackets mark the preferred action for that situation.

### A. First use and identity

| Surface | Layout and actions | Critical exit or negative case |
|---|---|---|
| Launch / restore | Resolve the account and incoming link before private content. [Retry] on failed restore. | No previous user's photo, marker, chat, draft or widget during rehydration. |
| Public home | One sentence, real public previews and distinctly marked ideas. [Explore map], Create account, Sign in, optional quick tour. | No misleading nearby promise. Empty area offers choose area or start an idea. |
| Tour / tips | [Got it], Skip tips, Replay in Help. Explain a pin at use. | No repeated tip on return, modal focus trapped only while visible, restore origin. |
| Sign in / signup | Email, password, Show/Hide, Forgot password, [Continue], change mode, Explore demo, Keep exploring, policy. | Preserve exact template, link, selected place and safe return intent. Never auto-publish after login. |
| Email confirmation / callback | Explicit confirmation, resend with cooldown, change email, recovery, reopen app. | Invalid, expired, already-used, second device and interrupted links have a recovery path. No tokens in telemetry. |
| Profile completion | Required identity and eligibility, optional interests/avatar, [Continue], Skip optional. | Enforce existing 16+ policy server-side. Hide private birth data. Check minor-specific limits. |
| First real session | [Invite a friend] or create with a chosen place. Optional demo switch clearly labeled. | No location, contacts or push wall. Zero friends never produces a dead map. |

### B. Map, discovery and status

| Surface | Layout and actions | Critical exit or negative case |
|---|---|---|
| Map resting | Search and a short filter strip. Recenter, place selection, map controls. Keep active sharing visible. Group display, weather and low-frequency controls. | Show location denied separately from sharing off. Keep usable map/list without GPS and a retry for failed tiles. Preserve attribution. |
| Search | Places, Beacons, people, communities grouped. Clear, cancel, recent where private. [Use this place] after selection. | Ignore late responses, clear cross-account search cache. Return with camera and query intact. |
| Area and filters | Current area, time, people, category, source, eligibility where available. Show applied count, [Show results], Reset, Cancel. | Cancel discards staged edits. No results offers remove filters or expand area. Explore this area only after meaningful pan. |
| Display / navigation | Standard, Satellite if supported, theme, recenter and accessible list. | Nonavailable layer unavailable honestly. No duplicate compass dropdown. Respect active bottom sheet and keyboard. |
| Cluster | Distinct avatar/Beacon stacks, count, short previews. Tap to zoom when useful, otherwise open grouped list with search for dense clusters. | At max zoom all coincident items still reachable. Test 1/2/5/6/50+, edge clipping, rapid zoom, rotation, themes and platform siblings. |
| Idea / place pin | Label “Idea • Host this” with [Create here], change place and cancel. | Selecting a suggestion never commits a user or creates a fake public event. Clear temporary marker on cancel. |
| Beacon preview | Title, useful time, authorized area, avatar stack/count, [Join / Request / Open], expand. | Same response as detail and feed. Drag or Back restores camera. Avoid map gestures passing through sheet. |
| Friend preview | Name, explicit free-until, note, current shared Beacon. [Message] or [Invite], Ping, View profile. | Never infer availability or coordinates. Contact and exact activity visibility reflect relationship. |
| Community preview | Name, type, member context if permitted, relevant active Beacons, [Open / Join / Request]. | Restricted membership lists and private community activity stay hidden. |
| Surprise / nearby | Existing idea generator offers [Apply idea], Another, Cancel. Full Side Quest offers filters and Beacon/Ping handoff. Real results say [Open Beacon]. | Cancel is lossless. No new posts, currencies, duplicate randomness or mandatory wizard. Preserve locked date, people, place and settings. |
| Sonar | One shared manager from map, profile, DM and Beacon. Separate regular opt-in audience, direct one-hour and event-limited sharing. Show recipients, precision, last update, expiry, [Stop] and Stop all. | Verify current server caps against requested event end or four-hour maximum. Foreground updates only. No automatic share on joining. Overlapping grants retain only independently authorized precision. Stop, block, removal and sign-out invalidate visibility. |

### C. Beacons, creation and decisions

| Surface | Layout and actions | Critical exit or negative case |
|---|---|---|
| Beacons home | One current/next commitment, compact pending summary, Your people, nearby, secondary saved tools. [Respond] goes to the same actionable set as the badge. | Deduplicate featured items within this view. Keep counts distinct from news. Badge 73 in demo is a test case, not evidence of a production bug. |
| Browse | Search, filters, map toggle, compact cards, stable order. | A public preview uses the safe projection. No leaking meeting rooms, virtual links or hidden attendees. Preserve scroll on return. |
| Friends / status | [Set availability], until, audience, note, clear. Friends carousel with See all. Profile opens on avatar. | Separate status from activity and Sonar. Busy or expired is not free. No stale status after background/resume. |
| Create launcher | [New Beacon], quick starts, active draft if real. “Still deciding?” opens Ping, Find a time, Vote, Random draw with plain one-line intent. Plan, Note and Surprise remain reachable. | Don’t bury Ping if usage is high. Don’t repeat the template browser. Expose time poll only when supported. Keep existing direct shortcuts. |
| Template browser | Search, recent/saved, category, [Use template], preview, star if supported. | Preview must not select. Blank start remains possible. Private template visibility enforced. |
| Drafts | [Resume], preview, delete with confirmation, discard changes or continue editing. | Separate real drafts by account. Never silently erase on failed submit, retry or Back. Label in-memory vs persistent support honestly. |
| Basic editor | Title, When + duration, Where / Online, Who and a summary of joining rules. [Create Beacon], Preview, Save draft. | No forced extra steps. Show first invalid field and preserve inputs. No hidden required field. Avoid publishing twice on double tap. |
| Time | Now, In 30 min, Later today, Tomorrow, custom date/time, duration. [Done]. | Show resulting date, local start/end and zone when relevant. Now means publish time. Reject elapsed choices, test midnight and DST gaps/overlaps. |
| Place / online | Search, map pin, confirmation, change, optional arrival notes. Online uses meeting link when allowed. | No physical distance for virtual. Public area distinct from exact meeting details. No URLs or private addresses in unauthorized previews. |
| Who / joining | Search friends, Squads and private lists. Select, review count, remove and [Done]. Visibility, invitation, notification and admission summarized independently. | Test overlapping lists, removed friends, no recipients, full capacity and permission changes. Never silently widen audience. |
| Advanced settings | Expand Tools, appearance, description, capacity/needed, roles, planning links and optional aspirations where supported. | Summarize chosen values when collapsed. Losing an entitlement never silently deletes existing work. |
| Preview / publish | Render real card and audience explanation. [Create Beacon] once. Success offers [Invite / Share] and Open Beacon. | Handle server success plus share failure as “Created · retry sharing”. Keep same ID, avoid a second Beacon. Dismiss optional plan linking safely. |
| Responses & Invitations | Group by actions needed. Inline responses, change answer, expand details, open original. Separate history from active items. | Counts use selectBeaconAttention and real filters. Reconcile muted, withdrawn, expired, answered and reopened items. |
| Ping | “Interested in studying?” Proposed time optional. Interested, Maybe, Pass. Host [Create Beacon] from responses. | Distinguish reply deadline from activity time. Show whose response is pending only to allowed viewers. No forced conversions. |
| Find a time | Date-grouped slots, local time zone, Yes/Maybe/No, None work, [Save availability]. Host [Pick this time] then review. | A changed slot must not inherit a stale answer. Let user change before deadline. Finalizing twice opens the same result. |
| Vote / draw | Add alternatives, reorder/remove when allowed. Vote shows selection rule. Draw shows eligibility and [Draw] for authorized host. | Results, tie, ended, no eligible option, removed option, retry and archived result. Never reroll on refresh. |
| Organizer planning | Open proposals, past decisions, choose outcome, cancel or resume, [Open resulting Beacon]. | Maintain one decision and one canonical result across chat, Responses, Plan and links. Preserve original audience and organizer rights. |

### D. During and after a Beacon

| Surface | Layout and actions | Critical exit or negative case |
|---|---|---|
| Adaptive card | One tappable title/body, time, place, faces and count. One state-specific action. Keep Save and overflow secondary. | No nested double actions. Remove duplicate reaction/chat/tool strips where unnecessary. Preserve deep access in detail. |
| Overview | Overview, People, Tools, Chat where enabled. Title, host, meeting details, [RSVP / Directions / Join online / Open chat]. | Replace hidden details with a clear reason. Show changed time/location and canceled state before stale instructions. |
| People / hosting | Counts by state, role labels, [Approve / Decline], invite, host transfer, check-in and removal only when authorized. | Pending isn't Going. Handle full final slot, stale approvals, last host leaving, and revocation. Organizer notes stay private. |
| Host management | Edit, save, cancel edits, manage participants, close joining, cancel Beacon, end or repeat if supported. | Confirm audience-impacting and destructive actions. State whether attendees will be notified. Preserve concurrent changes. |
| Arrival | Authorized instructions, [Directions] or [Join online], On my way and check-in where available. | On my way never enables location. Clear reminders after cancellation. No stale room data. |
| Comments / chat | Publicly visible discussion only when allowed. Distinguish audience from participant chat. Reply, react, report, retry. | Handle offline send without duplication. Respect block, removal, muted threads and revoked read permission. |
| Tool picker | Group enabled tools by purpose with a short summary. [Open tool], Switch tool, Back. Configure separately. | No clipped ribbon. Restore selected tool on return. Preserve paused data and use meaningful unavailable states. |
| Activity schedule | Highlight current stage. Start/advance/complete where supported. Separate edit, reorder and save. | Preserve timing offsets, linked tasks, reminders, revisions and time zone. |
| Checklist / bring items | Add, assign/claim, check, filter and undo. Explain prerequisites near blocked item. | No task duplication on retry. Test pagination, simultaneous claims, permissions and empty completion. Keep free functions free. |
| Focus timer | Focused clock, Start/Pause/Resume/Reset, secondary presets and history. | Confirm destructive reset. Verify background/resume, time drift and who controls shared sessions. |
| Teams / score | Teams, rounds and standings. Large +/− next to score, correction/undo, finish. | Prevent unintended increments, unauthorized changes or duplicate updates. Keep final result readable. |
| Journal / notes | Read view, [Edit], Save, Cancel, visibility and owner. | Distinguish private writing from shared notes. No silent overwrites. Verify drafts after interruption. |
| Media / Memories | Grid with captions. Add photo/video, audience choice, progress, cancel/retry, view and remove. | No automatic profile post. Verify consent, access after leaving, denied library permission and failed upload. Preserve original Beacon link subject to access. |
| Music / voice / extra tools | Trace actual implementations first. Show only working and authorized controls. | No new media infrastructure for release. Respect Android blocked microphone/camera permissions. Hide unavailable entry points with a meaningful fallback. |
| Ended / canceled | Ended prioritizes [Add memory] or [Repeat]. Canceled shows reason where allowed and Back. | Repeat starts a reviewed draft. Copy no stale RSVP, old messages, guest token, media, check-ins, votes or temporary grants. |

### E. Social, recurring plans, sharing and utilities

| Surface | Layout and actions | Critical exit or negative case |
|---|---|---|
| Squads | Chats and Communities. Search, Starred, Unread, [New conversation]. Row opens chat, avatar opens profile. | Show unread only for authoritative data. Muted state and hidden conversation permissions agree with badge. |
| DM / Squad chat | Header opens person/group. Composer, Send, attachment, [Start Ping] or Create Beacon. Actionable inline poll previews. | Deep link focuses exact message/decision. Chat and Responses reflect one reply. Handle keyboard, blocked DMs, retry, scroll and return. |
| Squad profile | Identity, next Beacon and purpose, Overview, Members, Activity, Settings as allowed. [Message / Join / Request], native share, QR. | Open, request and invite-only differ. Owner transfer, leave, removal and rejoin recheck membership. |
| Organization / Network | Consistent artwork and identity, child communities, public previews, Follow where implemented, role-aware controls. | Show public and private distinctions. Parent membership never implies access to private child content. |
| Person / friend requests | Shared profile header, status, interests and shared experiences. Add, Accept, Decline, [Message], Star, Invite, Report, Block. | No sharing of someone else's private lists or hidden data. Recheck after unfriend or block. |
| Find friends / invite | Username, QR, [Share invite], optional system contact picker. | User reviews outgoing message. Denied contacts permission has copy-link fallback. Avoid address-book uploads. |
| Private lists | Owner-only create, edit, remove, use as audience. | Members cannot infer private list name. Confirm changes that affect a current audience. |
| Your activity / calendar | Unified personal commitments, plans and calendar with legacy entries preserved. Today, month/week, agenda, search, past and [Repeat]. | Retain selected date, return scroll and deep-link params. Test overnight events, time changes, canceled history and partial loading. |
| Plan editor / detail | Multi-stop timeline, Add stop, connect existing Beacon, suggest stop, reorder, [Save], open stop. | Plan membership differs from per-stop RSVP. Verify timezone, overlap, online stop, view permissions, return to same stop and no duplicate publication. |
| Routines | Cadence, next occurrence, edit, [Run now], pause/resume and end. | Clearly distinguish running once and changing the series. Verify scheduler on hosted environment before promising automation. |
| Guest link management | Separate [Share guest link] from Copy member link. Explain audience, expiration, view vs response, revoke and replace. | Capability off means no guest claim. Preserve stable link through edits. Only explicit replacement invalidates a working address. |
| Guest web / app handoff | Show safe event details, who invited, response controls when authorized, eligibility and email code when required, [Save response], change, calendar, optional Open app. | No forced installation. Test preview-only, expired, revoked, full, invalid code, returning guest, cancellation, stale version, private calendar content and unsupported browser. |
| Guest claim | Review identity and previous answer, [Connect to my account], cancel. | Require explicit claim. Account switch, duplicate membership and conflicting answers must not double-count the same seat. |
| Updates / push | Changes and reminders link to the exact target. Preferences, mute and quiet hours. | Test push denied, cold/warm app, recent cancellation, removed user and missing destination. No sensitive lock-screen content. |
| Own profile | Avatar and identity, availability, note/current activity, Sonar, upcoming, memories, interests, edit, Settings. | Keep management secondary. Resolve duplicate Profile settings routes if identical. Public preview must match actual viewer permissions. |
| Library / collection | Filter by actual content types, search, open original, reuse or unsave. | Clean empty states, remove from collection distinct from deleting source. No access after revocation. |
| Premium / Boosts / rewards | Settings shows current benefits and usage. Authorized Squad boost manager only. Keep purchases disabled unless truly provisioned. | No staged upgrade pretending to charge. Test Free, Plus, Pro, expiry, demo boundaries and no individual Beacon Boosts. |
| Help / safety / account | Help, replay tips, policy, support, report, block list, moderation as authorized, sign out and account deletion. | Explain consequences, allow cancel and show genuine completion. Verify reporting actually reaches a protected workflow. |
| Widgets / platform | Supported devices only. Preview, discreet/full, configure, deep link. | Never imply installability on unsupported platforms. Clear cached private content after logout or role loss. |
| Unknown or unavailable route | Clear explanation, [Return to Beacons] or correct parent and Retry when meaningful. | No endless redirects, whitespace-only pages or private titles in error screens. |

## Decision table for the shared Beacon action

Use current domain states, not a new parallel state machine. Test precedence when conditions overlap.

| Situation | Primary | Secondary / rule |
|---|---|---|
| Access revoked or unavailable | Back | Purge protected detail. Never keep a stale Join or Directions action. |
| Canceled | View cancellation | No live controls. |
| Ended and authorized | Add memory or Repeat | Only if permitted. |
| Active organizer | Open Beacon / Review requests | Show requests if pending. Organizer never joins own event by accident. |
| Visitor, permitted open event | Join | Sign-in continuation or authorized guest flow. No false success. |
| Approval required | Request to join | Pending is a status. Withdraw if allowed. |
| Full and outside | Full | Show waitlist only if backed by working support. |
| Already going, even if full | Open / Directions / Join online | Change RSVP remains available per policy. |
| Declined but still invited | Change RSVP | Recheck capacity and approval. Removed is different from declined. |
| Mutation pending / uncertain | Saving… / Check status | Reconcile from server before retry. Never create twice. |

## Release work in order

1. **Baseline and blockers.** Record branch, current failures, capability matrix, entry paths and screen inventory. Resolve misleading share fallbacks, account or location leaks, lost intent, broken publish/RSVP, crashes, and unreachable required controls before broad styling.
2. **Golden path.** Create from a map pin or conversation, choose any friends, publish, share, respond, get back to one correct activity. Verify receiver and host views. One real two-person experience is the first milestone.
3. **Decision path.** Ping, Find a time, Vote and Draw. Separate “When we meet” from “Reply by”. One authoritative final event. Cover repeated requests and stale links. Update labels across surfaces.
4. **Visual pass.** Polish shared rows and cards, then map, home, editor, detail, Squads, Profile and secondary workspaces. Preserve working gestures and routing. Remove duplicated actions only with a reachable replacement. Compare before and after.
5. **Operational acceptance.** Full local regression, isolated hosted preview, native iOS and Android with two accounts, moderation, public disclosures and store build. Update stale instructions. No rollout without owner authorization.
6. **Small pilot.** Start with three to five actual friend groups. Observe first use without narration. Expand only after invitees successfully respond, hosts trust the roster and groups independently organize another activity.

### QA scenarios that decide the release

- A first-time user receives a legitimate invite over text, opens on mobile web, completes verification if required, answers, closes the tab, returns and changes their answer. Host sees one current answer. Explicit claim does not duplicate it.
- Share disabled, origin missing or backend outdated. Member links are labeled honestly. Never disguise a regular URL as guest access. A closed member pilot can proceed separately when otherwise proven.
- Host sets capacity two including themself. Two eligible users request the final place together. Verify exactly one confirmed result for the last slot using the actual capacity semantics. Check every surface after refresh.
- From a Squad chat, send a Ping. A member replies. Offer three times spanning Central/Eastern. Change a slot. Finalize once. Chat, notification, calendar and map re-open the same Beacon. A late guest sees the final outcome instead of a stale decision.
- Stop location while sharing through overlapping direct and group grants. Verify each observer, last update, foreground, stale cache, block, permission denial, app background, logout and account switch. Never log raw coordinates.
- Approve a participant, change venue, then remove them. Test safe preview, chat, exact address, directions, notification, media and deep link. Confirm server-side permissions using authorized test fixtures.
- Plan with physical and online stops. Repeat after completion. Change timezone, pause Routine and run once. Confirm past data stays intact and no duplicate future occurrence.
- Interrupt create, edit or upload by switching apps, losing network, retrying and restarting. Keep entitled drafts separate per account. Verify confirmation reflects the actual server result.
- Smallest phone, dark/light, large text, VoiceOver/TalkBack, keyboard open, long translated title or name, 0/1/100+ rows, slow map and disabled permissions. Check last row, footer and safe areas.
- Verify report, block, account deletion, support, user-content filtering, purchase surfaces, associated domains, email delivery, generic push, stale widget clearing and release configuration. Do not claim native/hosted success from a web test.

### Engineering evidence

Start at AGENTS.md, _inventory.md, app/_inventory.md, docs/_inventory.md, src/features/_inventory.md. Read current app/(tabs)/_layout.tsx, src/features/people/attention.ts, beacons/CreateHome.tsx, beacons/screens/{ActivitiesScreen,ActivityDetailScreen,CreateScreen}.tsx, planning/PlanningKindSelector.tsx, maps/ platform siblings, profile/components/ProfileSonarCard.tsx, src/shared/locationSharing.ts and app.config.ts as relevant. Check current scripts before executing. Avoid printing environment values.

Use Node 24 per README. Run npm run typecheck, npm run lint and npm test. The default tests are a selected subset. Use the relevant npm run test:* scripts from package.json — rsvp, exploration, map-social, living-activity, plans, plan-editor, onboarding, guest, premium-tools, premium and beacon-expansion. Run browser journeys after their documented setup, including auth, onboarding, guest, release and export:web where relevant. Exercise actual interactions and persistence rather than checking for text alone. Document failures present before changes, introduced failures and checks blocked by unavailable services.

Measure cold/warm start, tab response, time to first useful marker, editor readiness, publish → host confirmation and guest save → roster update. Compare same fixtures and device. Use existing diagnostics, no personal data. Proposed usability targets for a small moderated pilot: 4/5 create a simple Beacon in under 45 seconds without coaching, 4/5 correctly explain who sees it, 4/5 answer an invitation without assistance, zero duplicate confirmations and zero unauthorized disclosures. These are targets, not measured results.

### Evidence to return

| Surface | Before → after | Tested person and device | Passed / blocked / deferred | Remaining action |
|---|---|---|---|---|
| Demo | | | | |
| Signed-in member pilot | | | | |
| Guest web | | | | |
| Native iOS / Android | | | | |
| Store submission | | | | |

Count routes reviewed, controls reviewed, controls exercised, blocked paths and high-severity issues. Don’t call the app ready until the claim matches the evidence. Treat unknown hosting state as unknown. Do not automatically ship the optional items.

### References

- [Project](https://github.com/Jonathan-Chan-Dawson/Squad-Beacon) and [public preview](https://squad-beacon.vercel.app)
- [Original UI blueprint](https://chatgpt.com/library?file_id=libfile_df0ed316dde0819187c859ab3bcc46c5&account_id=personal)
- [Beacon redesign](https://github.com/Jonathan-Chan-Dawson/Squad-Beacon/blob/master/docs/BEACON_UI_REDESIGN_PLAN.md), [guest boundaries](https://github.com/Jonathan-Chan-Dawson/Squad-Beacon/blob/master/docs/SB_CONNECTIONS_VALIDATION.md), [device checks to update](https://github.com/Jonathan-Chan-Dawson/Squad-Beacon/blob/master/docs/DEVICE_ACCEPTANCE.md)
- [Partiful time polls](https://help.partiful.com/en-us/articles/15525423-using-find-a-time-to-poll-guests-on-date-and-time), [Doodle finalization](https://help.doodle.com/en/articles/9457342-how-do-i-select-the-final-option-for-my-group-poll), [Apple Invites](https://support.apple.com/en-euro/guide/apple-invites/dev5266f8d6d/ios)
- [Apple buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [Android touch targets](https://developer.android.com/develop/ui/compose/accessibility/api-defaults), [App Review](https://developer.apple.com/app-store/review/guidelines/), [account deletion](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion)
