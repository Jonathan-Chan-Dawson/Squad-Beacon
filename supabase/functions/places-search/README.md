# Worldwide place search

`index.ts` proxies typed searches for signed-in accounts. Web and iOS select `osm`, which uses Photon with OpenStreetMap data. Android selects `google` for Google Places Text Search (New). It sends no GPS or social data and stores no queries/results. Migration `202610040005_places_search_budget.sql` limits requests to 30/account/hour and 1,000/app/hour. Configure Google Cloud quotas and billing alerts too.

## Operator setup

1. For Android, enable **Places API (New)** with billing. The Android Maps SDK key alone is insufficient. Restrict a separate server key to Places API (New), not an Android package/browser referrer.
2. Apply the budget migration. Set server-only `GOOGLE_PLACES_API_KEY` through the Supabase secret editor; never use `EXPO_PUBLIC_`, commit the key, or put it in shell history.
3. Set `WEB_ORIGINS` to exact web origins. Run `supabase functions deploy places-search`. The function validates Supabase Auth itself, like existing Edge functions.
4. Ensure public Terms/Privacy pages cover Google Maps Platform usage and the actual operator setup.

For web and iOS, optionally configure `PHOTON_API_URL` with an HTTPS Photon instance. The default is `https://photon.komoot.io`. See the [setup guide](../../../README.md) for provider limits. Keep OpenStreetMap attribution on Photon results and Google attribution on Android results.

References: [Places policy](https://developers.google.com/maps/documentation/places/web-service/policies), [Text Search fields and billing](https://developers.google.com/maps/documentation/places/web-service/text-search).

No key was copied, paid API called, or hosted function deployed by this implementation.
