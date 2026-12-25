import React from "react";
import { Text, View, Linking } from "react-native";
import { Action, Screen, Txt, useTheme } from "@/src/shared/ui";
export default function Legal() {
  const { styles } = useTheme();

  const support = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || "jon.dawson.world@gmail.com";
  const site = process.env.EXPO_PUBLIC_AUTH_ORIGIN?.trim().replace(/\/$/, "") || "https://squad-beacon.vercel.app";
  return (
    <Screen
      title="Privacy & support"
      eyebrow="PRIVACY & COMMUNITY"
      create={false}
    >
      <View style={styles.card}>
        <Text style={styles.h2}>What we store</Text>
        <Txt>
          Account details, your private birth date for age eligibility, profile,
          friendships, groups, beacon plans, RSVPs, messages, and comments. Each
          item is visible only to its authorized audience.
        </Txt>
        <Txt>
          Your live location is off by default. If you enable sharing, we keep
          only the latest point for the selected session. Access ends at expiry
          or revocation; expired points are removed by scheduled cleanup. We do
          not keep routes or sell your precise location.
        </Txt>
      </View>
      <View style={styles.card}>
        <Text style={styles.h2}>Your choices</Text>
        <Txt>
          Choose who sees each beacon. Stop location sharing at any time. Block
          accounts and report concerns from a profile or activity. To delete your account, open Profile, then Settings and choose Delete account under Account.
        </Txt>
        <Txt>
          Deleted accounts lose their app data. Safety reports are retained for
          up to 90 days, with the reporter account reference removed on account
          deletion. Inbox updates are retained for 30 days. Provider backup
          retention may delay removal from backups.
        </Txt>
      </View>
      <View style={styles.card}>
        <Text style={styles.h2}>Community standards</Text>
        <Txt>
          Be respectful. No harassment, threats, impersonation, hate, sexual
          exploitation, or sharing someone else’s private information. Do not
          use the app to track someone without their permission. Only invite
          people you know.
        </Txt>
        <Txt>
          Squad Beacon is for ages 16+. It is not an emergency or
          safety-monitoring service. For immediate danger, contact local
          emergency services.
        </Txt>
      </View>
      <View style={styles.card}>
        <Text style={styles.h2}>Support & safety reports</Text>
        <Action title={support} secondary run={() => Linking.openURL("mailto:" + support)} />
        <Txt muted>Never send a password or sign-in code. For account deletion, use your registered email address.</Txt>
        {[
          ["Privacy policy", "/privacy"],
          ["Support", "/support"],
          ["Community & child safety", "/safety"],
          ["Request account deletion", "/delete-account"],
        ].map(([title, path]) => (
          <Action key={path} title={title} secondary run={() => Linking.openURL(site + path)} />
        ))}
      </View>
    </Screen>
  );
}
