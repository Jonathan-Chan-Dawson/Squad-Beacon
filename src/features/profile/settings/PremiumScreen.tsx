import type { PremiumFeature } from "@/src/shared/premiumFeatures";
import { resolvePremiumFeature } from "@/src/shared/entitlements";
import { PersonalMembershipSummary } from "../components/PremiumEntry";
import React from "react";
import { Text, View } from "react-native";
import {
  CalendarDays,
  Check,
  CreditCard,
  Images,
  Minus,
  Radio,
  Sparkles,
  type LucideIcon,
} from "lucide-react-native";
import { PremiumBoostSummary } from "@/src/features/people/screens/SquadBoostScreen";
import { Screen, Txt, useTheme } from "@/src/shared/ui";
import { useBeacon } from "@/src/shared/store";
import {
  personalTemplateUsage,
  premiumCatalog,
  resolvePersonalEntitlements,
  type PremiumTier,
} from "@/src/shared/entitlements";
import { DemoTierSelector } from "./PremiumUI";
type Benefit = {
  name: string;
  values: [boolean | string, boolean | string, boolean | string];
  supported?: boolean;
  feature?: PremiumFeature;
};
type BenefitGroup = { title: string; icon: LucideIcon; rows: Benefit[] };
const tiers: PremiumTier[] = ["free", "plus", "pro"];
export default function PremiumScreen() {
  const { data, userId, demo } = useBeacon();
  const { styles, colors } = useTheme();
  const entitlement = resolvePersonalEntitlements(data, userId);
  const usage = personalTemplateUsage(data, userId);
  const toolsAvailable = !!(data.is_demo || data.capabilities?.premium_tools);
  const advancedAvailable = !!(
    data.is_demo || data.capabilities?.advanced_beacon_tools
  );
  const sections: BenefitGroup[] = [
    {
      title: "Beacon Tools",
      icon: Radio,
      rows: [
        {
          name: "Personal Beacon templates",
          values: tiers.map((t) =>
            String(premiumCatalog[t].beaconTemplates ?? "∞"),
          ) as Benefit["values"],
        },
        { name: "Checklist items", values: ["∞", "∞", "∞"] },
        { name: "Reusable lists", values: [false, true, true], feature: "checklist_presets" },
        { name: "Bring Items", values: [true, true, true] },
        {
          name: "Activity schedules",
          values: [false, true, true],
          feature: "agendas",
        },
        {
          name: "Responsibilities & live stages",
          values: [false, false, true],
          feature: "agenda_coordination",
        },
        {
          name: "RSVP questions & organizer notes",
          values: [false, true, true],
          feature: "hosting",
        },
        {
          name: "Delegated hosting & check-in",
          values: [false, false, true],
          feature: "hosting_coordination",
        },
        {
          name: "Multi-round scoring",
          values: [false, false, true],
          feature: "score_rounds",
        },
        {
          name: "Assignments, due dates & reminders",
          values: [false, true, true],
          feature: "checklist_details",
        },
        {
          name: "Custom focus & saved presets",
          values: [false, true, true],
          feature: "focus_sequences",
        },
        {
          name: "Grouped focus & private summaries",
          values: [false, false, true],
          feature: "focus_groups",
        },
      ],
    },
    {
      title: "Planning & Calendar",
      icon: CalendarDays,
      rows: [
        {
          name: "Personal Plan templates",
          values: tiers.map((t) =>
            String(premiumCatalog[t].planTemplates ?? "∞"),
          ) as Benefit["values"],
        },
        { name: "Standard Plans & Calendar", values: [true, true, true] },
        { name: "Single-Beacon repeats", values: [true, true, true] },
        { name: "Multi-Beacon repeats", values: [false, true, true] },
        {
          name: "Preparation overview",
          values: [false, false, true],
          supported: toolsAvailable,
        },
        {
          name: "Team rotation & Council readiness",
          values: [false, false, true],
          supported: advancedAvailable,
        },
      ],
    },
    {
      title: "Memories & Customization",
      icon: Images,
      rows: [
        { name: "Journal templates", values: [false, true, true], feature: "journal_templates" },
        { name: "Galleries, covers & icons", values: [true, true, true] },
        {
          name: "Albums & highlights",
          values: [false, true, true],
          supported: advancedAvailable,
        },
        {
          name: "Rich Journals & tags",
          values: [false, true, true],
          supported: advancedAvailable,
        },
        {
          name: "Additional palettes & styles",
          values: [false, true, true],
          supported: advancedAvailable,
        },
        {
          name: "Multi-Beacon Afterglow",
          values: [false, false, true],
          supported: advancedAvailable,
        },
        {
          name: "Linked reflections & layouts",
          values: [false, false, true],
          supported: advancedAvailable,
        },
      ],
    },
    {
      title: "Squad Boosts",
      icon: Sparkles,
      rows: [
        {
          name: "Included Boosts",
          values: tiers.map((t) =>
            String(premiumCatalog[t].squadBoosts),
          ) as Benefit["values"],
        },
      ],
    },
  ];
  const divider = {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 16,
    gap: 10,
  };
  const labelStyle = { flex: 1.9, minWidth: 0, paddingRight: 8, paddingVertical: 9, justifyContent: "center" as const };
  const currentTier = { backgroundColor: colors.primary + "14" };
  const cellStyle = {
    flex: 1,
    minWidth: 0,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };
  return (
    <Screen title="Membership" eyebrow="" compactHeader create={false}>
      <View style={[styles.card, { gap: 12, padding: 16 }]}>
        <Text accessibilityRole="header" style={styles.label}>Your membership</Text>
        <PersonalMembershipSummary management />
        <Txt muted>Compare planning tools and limits.</Txt>
        <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
          {([
            ["Beacon templates", usage.beacon_templates, entitlement.beaconTemplates],
            ["Plan templates", usage.plan_templates, entitlement.planTemplates],
          ] as const).map(([label, used, limit]) => (
            <View key={label} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
              <Text style={styles.muted}>{label}</Text>
              <Text testID={`premium-usage-${label}`} style={styles.label}>
                {used} / {limit ?? "Unlimited"}
              </Text>
            </View>
          ))}
        </View>
        {!demo && !data.capabilities?.premium && <Txt muted>Membership verification unavailable.</Txt>}
      </View>
      <Text accessibilityRole="header" style={styles.h2}>Compare memberships</Text>
      <View testID="premium-comparison" style={{ gap: 0 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "stretch",
            paddingVertical: 4,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <View style={labelStyle}>
            <Text style={styles.label}>Monthly</Text>
            <Txt muted>Price preview</Txt>
          </View>
          {tiers.map((tier, index) => (
            <View key={tier} style={[cellStyle, tier === entitlement.tier && currentTier, { gap: 5, paddingVertical: 8 }]}>
              <Text style={[styles.label, { color: colors.primary }]}>
                {["Free", "Plus", "Pro"][index]}
              </Text>
              <Text testID={`premium-price-${tier}`} accessibilityLabel={premiumCatalog[tier].price}
                style={[styles.body, { fontSize: 13, textAlign: "center", fontVariant: ["tabular-nums"] }]}>
                {premiumCatalog[tier].price.split("/")[0]}
              </Text>
            </View>
          ))}
        </View>
        <Text style={[styles.muted, { paddingTop: 8 }]}>BEACON+ Plus and Pro are in beta. Prices are monthly.</Text>
        {sections.map(({ title, icon: Icon, rows }) => (
          <View key={title}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                paddingTop: 24,
                paddingBottom: 10,
              }}
            >
              <Icon size={18} color={colors.primary} />
              <Text style={styles.label}>{title}</Text>
            </View>
            {rows.map(({ name, values, supported, feature }) => (
              <View
                key={name}
                testID={`premium-benefit-${name}`}
                style={{
                  flexDirection: "row",
                  alignItems: "stretch",
                  minHeight: 46,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                }}
              >
                <View style={labelStyle}>
                  <Text style={[styles.body, { fontSize: 13, lineHeight: 19 }]}>
                    {name}
                  </Text>
                </View>
                {values.map((value, index) => {
                  const pending =
                    value === true &&
                    (feature
                      ? resolvePremiumFeature(data, feature).status !==
                        "available"
                      : supported === false);
                  const label = pending
                    ? "Coming soon"
                    : value === true
                      ? "Included"
                      : value === false
                        ? "Not included"
                        : value === "∞"
                          ? "Unlimited"
                          : value;
                  return (
                    <View
                      key={tiers[index]}
                      accessible
                      accessibilityLabel={`${["Free", "Plus", "Pro"][index]} · ${name} · ${label}`}
                      style={[cellStyle, tiers[index] === entitlement.tier && currentTier]}
                    >
                      {pending ? (
                        <Text
                          style={[
                            styles.body,
                            { fontSize: 11, color: colors.muted },
                          ]}
                        >
                          Soon
                        </Text>
                      ) : typeof value === "string" ? (
                        <Text style={[styles.label, { color: colors.primary }]}>
                          {value}
                        </Text>
                      ) : value ? (
                        <Check size={18} color={colors.primary} />
                      ) : (
                        <Minus size={16} color={colors.muted} />
                      )}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        ))}
        <Txt muted>∞ Unlimited</Txt>
      </View>
      <View style={[styles.card, { padding: 14, gap: 6 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Sparkles size={18} color={colors.primary} aria-hidden />
          <Text accessibilityRole="header" style={[styles.label, { flex: 1 }]}>Squad Boosts</Text>
        </View>
        <Txt>2 pooled Boosts unlock Plus · 4 unlock Pro</Txt>
        <Txt muted>Shared perks include Free members. Personal libraries stay private.</Txt>
        {entitlement.squadBoostStatus !== "available" && <Txt muted>Squad Boosts · Coming soon</Txt>}
        <PremiumBoostSummary />
      </View>
      <View style={divider}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <CreditCard size={18} color={colors.muted} />
          <View style={{ flex: 1 }}>
            <Txt>Billing management · Coming soon</Txt>
          </View>
        </View>
      </View>
      {demo && (
        <View style={divider}>
          <DemoTierSelector />
        </View>
      )}
    </Screen>
  );
}
