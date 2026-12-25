# Squad Beacon store release

Both platforms use `com.squadbeacon.app`. Review the publisher identity, monitoring inbox, retention practices and provider list before release. Keep the public pages and store disclosures aligned with the actual production build.

## Listing draft

**Squad Beacon**
Make plans with friends

Find a time, pick a place and bring your friends together.

Browse public Beacons or start with an activity idea. Send a Ping to find out who's interested, vote on a time and share a Beacon with your group. See replies, coordinate in chat and choose who can see your location. You can browse before creating an account.

- [Support](https://squad-beacon.vercel.app/support)
- [Privacy policy](https://squad-beacon.vercel.app/privacy)
- [Account deletion](https://squad-beacon.vercel.app/delete-account)
- [Safety and child protection](https://squad-beacon.vercel.app/safety)

## Release checks

1. Verify Expo production environment values, signing credentials, Android Maps key restrictions, push credentials and Supabase email redirects. Confirm the identity and contact details for each store. Use `eas build --profile production --platform all` after credentials are configured.
2. Test on iPhone and Android through TestFlight and Play testing. Verify email confirmation, guest browsing, idea to draft, invitations, messaging, blocking, reporting, notification controls and stopping location sharing. Try denied permissions and a slow connection.
3. With disposable accounts, upload an avatar and a shared memory, then delete one account. Verify its login and uploads are gone and the other account still works. Verify support requests reach the inbox. Never request a password or verification code.
4. Capture real device screenshots with fictional people and locations. Show discovery, planning, a Beacon with replies and squad chat. Supply a working review account and review notes privately through each console.
5. Complete age ratings, user-generated content, child safety contact, privacy and Data safety forms. Review email, birth date, identifiers, precise location, contacts, messages, media, interactions, push tokens and provider logs. Validate each answer against the final SDK configuration. Confirm report moderation coverage.
6. Upload the first Android bundle in Play Console. Complete any required closed testing and request production access. Submit each reviewed build through its store console. Keep real-money purchases disabled until store billing and receipt validation are ready.

## Dependency review before submission

The December 25 SDK 57 check found no critical production advisories after compatible updates. Run `npm audit --omit=dev` again before signing. Review the five high findings in css-select, decode-uri-component, domutils, expo-router and query-string, plus six moderate findings in @expo/fingerprint, css-what, expo, lucide-react-native, minimatch and react-native-svg. The audit includes build tools. Verify affected paths and follow supported Expo upgrades before release. Avoid forcing an SDK downgrade or mixing router majors.
