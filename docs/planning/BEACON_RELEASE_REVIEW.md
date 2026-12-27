# Squad Beacon release review

Use the [October product brief](https://docs.google.com/document/d/1mmr4JlababLbea1WHNpOUbNWxRTAuuBs-wNOdjQ81jE/edit) as product history. The goal is to make everyday plans with friends quickly. Check the [design direction](DESIGN_DIRECTION.md) and [release checklist](../STORE_RELEASE.md) before shipping.

## Order of work

1. First visit. Make the first decision obvious. Keep guest exploration, invitations, optional personalization and help available without making someone read the same introduction twice.
2. First Beacon. Test a blank activity and a template, change time and audience, recover a draft, check what others will see and publish once. Show the difference between an idea, a Ping and an invitation.
3. Membership. Keep the basics free. Show actual limits, how shared tools work and where each benefit applies. Example prices are a preview. Keep demo switches separate from real access.
4. During a meetup. Check typing, search, permissions and saved data inside each tool. A locked feature should explain itself before asking someone to do work.
5. Release decision. Run phone-width checks in both themes and repeat with real accounts on physical devices. A simulator, a demo session or successful compilation alone cannot establish readiness.

## Scope decisions

The brief's current, upcoming and past activities, friend availability, private audiences, Pings, group decisions, templates, calendar, memories and tools remain the core. Keep the calendar available, survey optional and location opt-in. Keep personal templates separate from benefits pooled by a Squad.

The brief's “Pulses” appear on the map as [Live Updates](../../src/features/pulse/usePulse.ts). They cover crowd levels, waits and parking. Keep these distinct from ideas and friend availability. Verify report expiry, moderation and visibility on the hosted service. Don't promise paid ranking, ads, storage amounts, automatic arrival, AI services or yearly billing from the older brainstorm. Confirm the actual feature flags and store products before advertising benefits.

## What to keep from the seven-tab brief

| User need | Current path | Release decision |
| --- | --- | --- |
| Find people for something ordinary | Your People → Free → Plan with friends | Keep adding friends and setting availability ahead of optional profile setup. Test with two unrelated accounts before inviting a wider group. |
| Decide on an activity | Ping, Find time, Vote or Draw → review → Beacon | Preserve the question, audience and invitations during handoff. A suggestion is an idea until someone hosts it. |
| Make a plan without sharing location | In person or Online, audience, approval and preview | Show the meeting link only after access is granted. Keep check-in manual. Test both approval and denial with another device. |
| Invite someone outside the app | Guest invitation, with view or verified participation when enabled | The app has a guest flow. Check the deployed invitation origin, expiry, revocation and guest permissions before promoting it. |
| Run the meetup | Checklist, schedule, teams, timer, notes and memories | Keep the core usable for Free members. Preserve history and consent when access changes. |
| Reuse what worked | Templates, multi-stop Plans and routines | Keep the calendar available. Show personal quotas and Squad benefits separately. |
| Make discovery useful | Real public plans, filters and on-demand suggestions | Measure whether enough people can find a real plan. Do not present generated suggestions as events or live reports. |

## Membership before launch

The [catalog](../../src/shared/premiumFeatures.ts) and [entitlements](../../src/shared/entitlements.ts) determine the comparison. Free, Plus and Pro allow 10, 50 and unlimited personal Beacon templates, and 2, 10 and unlimited personal Plan templates respectively. Plus includes two Boosts and Pro includes five. Shared benefits depend on the eligible Squad and Beacon. Personal features stay with the account.

The brief gives inconsistent annual pricing. Leave purchases off while pricing is a preview. Before charging anyone, test the store purchase, receipt verification, restore, renewal, cancellation, downgrade and refund paths with sandbox accounts, including access to existing shared data after a downgrade.

## Release review outcome

**Recommendation — invite a small group first.** The path from sign-up to a shared Plan worked in a two-account browser simulation. The mobile layout keeps a single Create action reachable and puts joining rules above long descriptions. The membership guide covers all 25 catalog entries. A member can reach it at the Free template limit, return with the draft intact and save after a simulated upgrade.

The review covered production web layouts, mocked authentication, demo interactions and local PGlite migrations. It included recovery from interrupted signup, audience choices, saved drafts, the Vote and Draw round trip, consent, role restrictions and disappearing benefits.

The [development preview](../../README.md) now skips minification. All five developer-lab checks passed, including all ten demo scenarios, welcome and account isolation, tip dismissal and reset, first-publication feedback and small-screen layouts. Friend requests appear in Profile. Beacon invitations and pending group decisions belong in Beacons.

Before broad release, repeat the [store checks](../STORE_RELEASE.md#release-checks) on signed builds with fresh real accounts. Start with email delivery and a cold-start confirmation link, then confirm that a friend sees the right invitation, can reply and can join a plan. Check that hidden meeting details stay hidden until access is granted. Test denied permissions, notification delivery, reporting, blocking and account deletion. Keep commerce disabled until verified separately.
