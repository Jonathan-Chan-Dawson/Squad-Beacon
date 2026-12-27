Cross-feature shared code

- SignalBurst.tsx adds reduced-motion-aware artwork to creation receipts and the shop unlock.
- SignalScout.tsx draws the illustrated guide for entry, onboarding, help and creation.

- types.ts, store.tsx, demo.ts, supabase.ts: shared data contracts, app state/actions, demo fixture/actions, and backend client.
- demoMapFixtures.ts: demo Map activity across all 50 states and DC, including Auburn University, statewide Beacon coverage for Indiana, Ohio and Alabama, and standalone Beacons outside major hubs.
- accountReadiness.ts: shared required-profile readiness for app entry and optional onboarding-progress initialization; survey status never gates either.
- domain.ts, browsing.ts: common validation, visibility, and feed derivation helpers.
- ui.tsx, MotionPressable.tsx, themes.ts, preferences.tsx, useNow.ts: design primitives, reduced-motion-aware press feedback, paired light/dark palettes, device/light/dark appearance preferences, persisted display settings, and clock hook.
- templates.ts owns publicRecipes, the ordered built-in list used by Create, its editor and Map ideas. Preserve numeric recipe links when editing this list. interestCatalog.ts owns the interest catalog.
- search.ts: accent-insensitive all-word matching over explicitly supplied visible fields.
- exploration.tsx: account-scoped Map/Upcoming search, audience/category/time plus optional date/join/place filters, selected-area state, and coordinate/bounds helpers; never requests GPS automatically.

Feature-specific business rules belong under src/features/; keep only true cross-feature contracts here.

- Theme compatibility retains existing family IDs and legacy color aliases. Essential Dark initializes new preferences; saved families and explicit appearances are retained, including legacy implicit light/dark choices.

- mobilePresentation.ts, SystemBars.tsx: shared native page/sheet presentation and focus-scoped immersive status-bar requests; status icon style follows the active appearance.

- AppNavigation.tsx / AppNavigation.native.tsx and SystemBars.tsx / SystemBars.native.tsx: preserve web presentation while native opts into themed push/modal transitions and focused system-bar requests.

- SocialChoiceRow.tsx: shared accessible selection/browse rows and category rail for people, creation audiences and community association.

- dateTime.ts and DurationControl.tsx: timezone-aware local date/time conversion and shared hours/minutes presets/validation. ChoiceStrip.tsx presents wrapping preset and radio choices for start time, duration and location. components/DateField(.native).tsx supplies labeled platform controls.

- NavigationTabs.tsx: theme-aware underlined primary tabs and compact filter chips, with focus and reduced-motion support.
- NavigationGlass.tsx: shared frosted navigation bars, Android blur targets and reduced-transparency fallback.

- Explicitly centered Sheet and Dialog surfaces use short reduced-motion-aware fades; non-centered sheets retain their existing spring presentation. Long centered/anchored web menus retain thin theme-colored scrollbars.

- entitlements.ts: typed Free/Plus/Pro catalog, personal/Beacon/Squad resolution, personal template quotas and demo downgrade pausing. Real grants come only from authorized snapshots; demo tiers stay session-scoped in store.tsx.

- Plan editor snapshots include authorized private configurations and plan_editor/recurrence_v2 capabilities. getCurrentData provides the current viewer-matched snapshot for conflict review; demo session identity isolates draft storage across fresh sessions.

- premiumFeatures.ts and entitlements.ts: typed personal/shared feature catalog, capability-aware personal/Beacon/Squad decisions and continuity rules. Verified projections never grant resource-editing permissions; demo overrides remain isolated.
