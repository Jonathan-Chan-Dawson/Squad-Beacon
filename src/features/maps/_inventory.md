Maps feature

- BeaconIdeas.tsx and ideaCatalog.ts supply editable template ideas. ideaCities.json contains public-domain [Natural Earth populated places](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/) at 1:10m, ordered by maximum population and filtered to 50,000+ or scale rank below 6. Coordinates only anchor city labels. MapScreen generates ideas on demand and mapDevicePreferenceModel retains up to 14 city and recipe references. Panning never generates a replacement.

- MyBeaconsSheet.tsx: underlined Hosting/Joined count tabs, category icons and time/location rows inside a scrolling 70% sheet.
- myBeacons.ts: authorized unexpired Hosting/Joined navigation; explicit Beacon context preserves discovery filters and restores the prior camera on removal.
- markerIdentity.ts: viewer-authorized relationship, lifecycle, sizing, and shared mini icons. Native and web share identity, context and lifecycle badges, Hosting and Joined beam eligibility, live pulse metrics, and friend freshness treatment.

- screens/MapScreen.tsx: full-map tab; coordinates search, safe area/context, inline discovery, area/compass, previews, and map options.
- MapPlaceActions.tsx: shared pin-anchored actions for long-press, place selection and bottom-right Choose a place. MapScreen owns selected-place source/phase, search replacement and query restoration; editor picking retains Use This Location. Search and Close stay in the header; a separate compact Get directions footer identifies Google Maps as its external destination. Place activity reuses PulsePlacePreview details-only confirmation/reporting controls.
- Map controls: Navigation, Layers and Weather share the top-right rail; Layers is the single style selector. Bottom-right Place reuses location picking, tap/drag pin adjustment, worldwide search, and a pin-anchored tooltip with direct creation actions before template-first Beacon or real Ping creation. Placement and Cancel preserve the user-controlled camera; Cancel restores the prior query without clearing selected markers or filters; editor picking retains its token return. Scale and attribution stay bottom-left.
- MapExplorationHeader.tsx: compact search and combinable All/Friends/Interests controls; fixed Surprise Me, Happening Now, and icon-only Filters. Dropdowns use real Private Lists and shared category/ranking state.
- discoveryFriends.ts: authorized friend-host/approved-attendance matching and private-list people scopes. Shared canonical filter normalization lives in shared/explorationFilters.ts.
- surpriseDiscovery.ts / SurprisePreviewActions.tsx: viewport-scoped weighted discovery cycles, eligibility rechecks, Try Another and explicit previous-view restoration. MapScreen owns the viewer/filter session; internal camera command acknowledgments gate native/web previews. Surprise is disabled during Plan Focus and absent during placement.
- AdvancedMapFilters.tsx: synchronized independent Happening Now/date restrictions, category checkboxes, For Me ranking and People & groups/Plans controls in a sticky-footer partial Sheet. All clears quick restrictions; Reset explicitly restores discovery defaults.
- filtering.ts: shared privacy-first Beacon filter selectors for Map and Upcoming, including local-date overlap and capacity/RSVP semantics; gates raw meeting-place details through the canonical profile-preview rule.
- MapPanel.tsx, MapTooltip.tsx: selected beacon and friend/map overlays.
- BeaconOverviewSheet.tsx: map-owned expandable Beacon sheet with compact, overview, and near-full-height snap states, accessible resize handle, and exposed-map dismissal. MapPanel restores tab/feature scroll offsets; actual modules are prioritized by lifecycle and category in mapBeaconFeatures.ts. One/two modules stay inline; larger configurations switch directly between usable module content.
- BeaconPanelNavigation.tsx, beaconToolPreference.ts: fixed text tabs with animated underline, single-row icon tool pills with overflow fades, touch swipe content frame, reduced-motion support, and device-local last tool selection scoped to viewer/Beacon. Preserve map-panel, beacon-activity-subtabs and beacon-sheet-content testIDs.
- BeaconSheetPeople.tsx: reuses ActivityDetailPeople, profile previews, canonical invitations/admission actions, and inline removal confirmation with existing permissions.
- MapRelationshipActions.tsx: shared Plan/decision context entry; Overview shows permitted stop progress and next scheduled stop. Suggested Beacon detail uses MapScreen's existing focus callback. Context removal retains ordinary filters and restores the prior camera.
- Overview retains the external BeaconMusicLink and canonical Repeat creation route. Web chat expands through the same sheet resize action; native chat opens the dedicated activity chat screen. Author previews retain existing permissions.
- components/BeaconMap.tsx, BeaconMap.native.tsx, BeaconMap.web.tsx: platform variants; keep these siblings together. MapScreen owns overlay controls via `hideControls`; `viewportInsets` reserves overlay-safe camera space on native and web. Native `mapPadding` is attached only after `onMapReady`, then tracks current inset values.
- cluster.ts handles screen-pixel grouping, initial framing, and conversion between native region spans and Mercator zoom.
- MapPresentationCache reuses Supercluster indexes within a stable longitude frame. The shared presentation budgets previews separately from authorized members. Run `node_modules/.bin/tsx scripts/measure-map-presentation.ts` for the deterministic presentation benchmark.
- relevance.ts: shared entity ranking for cluster previews.
- directions.ts: physical-location directions links; never includes the viewer's location.
- placeSearch.ts: validates bounded worldwide results without persistent caching.
- searchWorldwidePlaces.ts: authenticated Places proxy client; no Google key in the app.
- WorldwidePlaceSearch.tsx: explicit worldwide search, provider credits, and platform-safe result actions.

- Final map controls: search includes Explore area; All/Friends/Interests scroll separately from fixed Dices/Now/icon-only Filters. Context focus chips use their own rail. Share location opens the existing consent flow; active sharing exposes Stop/Manage.
- MapControlPopover.tsx: shared leftward anchored surfaces with outside-tap shield, Escape/Android Back dismissal, reduced motion, and screen bounds. Navigation, map-area weather, and Map Display are independently accessible and mutually exclusive.
- mapWeather.ts: debounced Open-Meteo current conditions, bounded ten-minute area cache, validation and unavailable/loading handling; persisted Show Weather preference. Native bearing callbacks support heading-only north reset; Leaflet has no compass.
- soloActivity.ts, MapPersonPreview.tsx: privacy-checked current solo Status Notes, compact activity previews and existing raised-hands reactions. The 202610120001 migration enables consented add/remove on visible current statuses without changing RLS or creating RSVPs.

- Web basemaps retain CARTO light/dark styling and attribution; app config forwards the exact EXPO_PUBLIC_CARTO_BASEMAPS_API_KEY environment value to the web tile URL via Expo extra. BeaconMap.web.tsx centers live Beacon ripple spans in the real badge face while preserving Leaflet anchors and reduced motion. Native aligns its screen-sized pulse with a settled-camera face projection; neither platform animates cluster members. Both use the canonical Beacon live predicate in features/beacons/beaconLive.ts. tests/browser/mapRipple.spec.ts exercises actual factory/CSS geometry without tile requests.

- Web dark basemap separates CARTO dark_nolabels and dark_only_labels tiles, brightens only the label layer, and shares retry/attribution behavior.

- components/BeaconLocationPreview.native.tsx: shared noninteractive, permission-gated physical-location mini map used by native detail and Overview; caller controls Map focus.

- nativeMapPresentation.ts: shared zoom modes, selected-marker protection, ranked Beacon grouping, neighbor-aware count placement and rendering budget; friend positions never feed Beacon density. Grouping uses tighter 36/44/72/18px screen-space distances across tiers with fractional-zoom compensation; friends group at 68px and mixed attachment uses 46px.
- clusterLayout.ts and clusterBloom.ts share cluster artwork and count placement. Street and neighborhood groups show up to two count categories. City groups show all populated categories. Avatar previews decrease with distance. Regional stars keep separate people, Beacon and planning counts below them. Overlapping star footprints merge.
- projector.ts and components/MapProjector.tsx draw grounded projection artwork for individual markers and clusters while retaining their geographic anchors.
- components/LivingMapMarkers.native.tsx: original-artwork native blooms, shared shadow/count styling and accessible expanded touch targets.

- Community discovery: Map previews and Beacon Overview use BeaconCommunityRow, batched viewer-authorized associations and canonical profile routes. communityReturnState.ts retains viewer/Beacon sheet position; camera, filters and contextual selection remain Map-owned.

- webConstellation.ts: Leaflet DOM adapter for the shared bloom geometry, progressive far/micro previews, exact accessible counts and direct singleton/explorer actions.

- Map selection: singleton markers open their exact preview; all genuine multi-item groups open Nearby without changing the camera. Map-only card density uses Bookmark and Close headers, compact linked context, and counted anchored Tools menus; public previews stay anchored to coarse coordinates. Explicit navigation, search, Plan focus and Zoom to Fit retain camera control.

- Plan Focus uses one tinted filter bar with icon actions to fit, open, or exit. It keeps regular Beacon pins, adds small stop numbers, and colors each route arrow to match the next Beacon category.

- The selected Beacon card puts Bookmark, Close, and the Plan stop shortcut in the patterned identity panel. The shortcut fits visible stops and shows directional arrows along authorized route legs. Hosting shares the time row above attendance, and Tools sits beside the primary action.

- beaconPinArtwork.ts and components/BeaconPinGlyph.tsx: shared category symbols and validated custom thumbnails. Selected pins and live pins you host can show a beam. Map friend rings reuse the Profile availability theme tokens.
- BeaconLocationPreview.web.tsx adds a compact, noninteractive CARTO mini map for authorized physical meeting locations beside arrival. Tapping opens the canonical Map; other web preview sizes retain their existing presentation.
