People feature

- socialSelection.ts / components/SocialSelector.tsx: controlled recipient selection with explicit supported kinds, compact category rails, secondary Friends/private-list filters, and bulk-selection undo. Stored spaces display as Organizations and stored organizations as Networks; membership never expands into invitations.
- Chat rows retain their existing layout, with a compact Friends/Add Friends separator before the start-chat friend rows.

- screens/MessagingHubScreen.tsx: same-tab Chats/Communities hub with independent Chats, Mine and Explore searches, guest login prompts, community creation and legacy entry parameters. The Squads tab accepts section=Communities with discover=yes to open Explore.
- privateLists.ts / components/PrivateListsSheet.tsx: eligible personal people filters, automatic Friends/Favorites and persisted owner-private list editing.

- components/CommunityAvatar.tsx, SquadIconPicker.tsx and squadIcons.ts: shared group/list symbols and an admin-only persisted Squad icon choice. People keep the existing privacy-aware ProfileAvatar minis/photos.

- screens/ResponsesScreen.tsx: full-screen live decision/invitation/join-request inbox; compact filters/rows and existing canonical actions. Tab-specific shortcuts filter the existing screen.
- MessagingHubScreen and CommunicationHubScreen use Chats/Communities access, one compact community requests row and a searchable vertical New Message directory. Interactive Ping cards remain in Squad chat.

- screens/SquadProfileScreen.tsx: one member-gated Squad Info overview; focused Members, Invite, Beacons & Plans and Settings routes retain existing handlers and normal Back navigation. Legacy tab parameters remain valid.
- squadProfile.ts: current-snapshot Squad membership, privacy, Beacon, Plan, Routine, Ping/Vote and linked-Organization selectors; Space parent access is selected in spaces/domain.ts.
- CommunicationHub.tsx / screens/CommunicationHubScreen.tsx: chat-first home and a separate Communities directory. Joined Networks, Organizations and Squads have card sections with dedicated searchable full lists with authorized member previews. HubDirectory provides paged, summary-only Explore sections with existing join and request actions.
- communication.ts: snapshot-safe inbox counts and People search, plus canonical Squad chat summaries with source-linked latest Ping previews and separate pending-response state.
- SocialDirectoryResults.tsx: stale-snapshot-safe paginated community summaries with server-backed join/request/invite actions.
- priority.ts: Friends Now relevance tiers; search uses shared/search.ts.
- DirectoryControls.tsx: labeled directory scope controls.
- InviteQR.tsx: invite code/QR presentation.
- MiniAvatar.tsx: compact people avatar presentation.

- screens/PersonProfileScreen.tsx: direct full profile, compact relationship actions, permission-gated Beacon/shared-context previews and contextual Safety & Privacy with confirmed friendship removal.
- components/ProfilePrimitives.tsx: compact action rows, accessible navigation and horizontal CommunityPreviewStrip overviews. Full directories retain vertical navigation.
- app/communities.tsx: focused community directory route; legacy links and entity identifiers remain stable.

- Prompt 2: SquadProfileScreen uses compact profiles, a combined three-item activity preview, horizontal member previews, virtualized focused Members, multiple authorized community disclosures and categorized guarded settings. VirtualizedCommunityDirectory owns full safe community lists and existing membership actions.

- components/PrivateListAvatar.tsx: shared Close Friends people icon and deterministic theme-aware custom-list initial colors in the selector and management.

- components/FriendFilterSelector.tsx and friendGroupFilters.ts: SocialSelector's filterFriends mode for invitations and Sonar; authorized group/list browsing narrows context-eligible accepted friends without selecting group audiences. Private List management stays inline.

- ResponsesScreen owns Needs Action and ordinary notice Updates. The global bell opens Updates. attention.ts derives tab counts from the same actionable invitations, planning rules, and chat boundaries used in the visible lists. FriendFilterSelector compact filters preserve complete eligible bulk sets and reject unions above the caller limit.

- MessagingHubScreen bounds its Chats/Communities header and virtualized content to the shared Profile content-width token; scrolling and retained section state remain in CommunicationHub.

- Chats/Communities and Friends category navigation share underlined tabs; Chats and Friends availability filters share compact chips.

- MessagingHubScreen places Private Lists beside the primary tabs. CommunicationHubScreen places New conversation beside search. Friends keeps active-list clearing in its filter row.

- squadBoosts.ts: isolated demo allocation ledger, allowance reconciliation, transfer waits, non-extending grace and simulated totals. screens/SquadBoostScreen.tsx serves /squad-boosts with flat progress, a Supported/Plus/Pro benefit grid, contribution and contributor sections, plus Overview shortcuts, Premium summaries and demo controls.

- Front End 4A: ProfilePrimitives supports quiet surfaced rows and icon-led management categories. Community directories retain virtualization and independent access while reusing authorized icons; member/invitation rows and compact Beacon previews share the same hierarchy.
