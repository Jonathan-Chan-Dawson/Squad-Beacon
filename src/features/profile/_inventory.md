Profile feature

- screens/ProfileScreen.tsx: identity, profile survey, aspirations, Friends & Lists entry, Beacon Memories, library links, and Widget Studio entry point.
- Beacon Score uses lifetime XP and the shared Rewards 3.0 level curve. Rewards Progress opens the private Score sheet. Profile owns the Mini Beacon and adjacent Shop shortcut through MiniBeaconControls. Server-confirmed starter taps advance eligible new accounts from Stage 0 to Stage 1.
- settings/SettingsScreen.tsx: direct /settings route implementation; owns seven theme palettes and System/Light/Dark appearance, avatar visibility, temporary location links, push and quiet hours, Beacon audience defaults, account actions, and support links.
- ProfileAvatar.tsx and AvatarToggle.tsx handle display and visibility. components/AvatarStudio.tsx edits the shared portrait seed from avatarArt.ts. screens/ProfileEditScreen.tsx confirms photo previews before avatar.ts uploads them.
- ProfileSurvey.tsx and aspirations.ts: profile survey and optional aspiration helpers.
- Profile personalization opens voluntarily from the compact Profile identity accessory or existing editor. Closing does not save or change survey status; successful saves merge with the latest owner snapshot.
- privacy.ts and screens/ProfilePrivacySettings.tsx: viewer-specific full-profile privacy gates and profile visibility controls at /settings/privacy.

- settings/ThemePicker.tsx: surface, primary and complementary-highlight previews; Essential Dark/Light shortcuts share one family and preserve saved family/appearance preferences.

- sonarSelection.ts and components/ProfileSonarCard.tsx: individual-recipient review, a shared expiry calculation for review and submission, expiry-preserving Save people, explicit extension, and the shared filtered people picker. app/location.tsx (including legacy Map links) opens this canonical control; device/session logic stays here.
- Sonar has no recipient-count cap; selections still require currently accepted friends and explicit review.

- ProfileSonarCard stages Choose People then Review Sharing before the existing permission/start sequence. ProfileScreen consumes section=aspirations and positions the About content.

- settings/PremiumScreen.tsx and PremiumUI.tsx: flat Free/Plus/Pro benefit grid, capability-aware benefit sections, personal template usage, Boost management summaries and separate shared demo controls. Settings exposes Premium and demo-only Demo Controls. Billing remains unavailable.

- Front End 4A: components/PremiumEntry and PremiumFeatureHint provide labeled Home/Profile membership discovery and contextual capability-aware access. premiumPresentation.ts derives benefit/progress labels from canonical entitlements; PremiumScreen shows membership usage followed by the visible Free/Plus/Pro comparison and Squad Boosts.
