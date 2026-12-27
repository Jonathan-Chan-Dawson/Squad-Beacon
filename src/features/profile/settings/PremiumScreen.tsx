import React, { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Images,
  ListChecks,
  Palette,
  Timer,
  Trophy,
  Users,
  Vote,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import { PremiumBoostSummary } from "@/src/features/people/screens/SquadBoostScreen";
import { Screen, Txt, useTheme } from "@/src/shared/ui";
import { useBeacon } from "@/src/shared/store";
import {
  personalTemplateUsage,
  premiumCatalog,
  resolvePersonalEntitlements,
  resolvePremiumFeature,
} from "@/src/shared/entitlements";
import {
  premiumFeatures,
  type PremiumFeature,
} from "@/src/shared/premiumFeatures";
import { PersonalMembershipSummary } from "../components/PremiumEntry";
import { DemoTierSelector } from "./PremiumUI";

type Guide = {
  title: string;
  icon: LucideIcon;
  basic: string;
  features: PremiumFeature[];
};

const guides: Guide[] = [
  {
    title: "Checklists",
    icon: ListChecks,
    basic: "Make a list and claim items to bring.",
    features: [
      "checklist_details",
      "checklist_organization",
      "checklist_presets",
      "checklist_dependencies",
    ],
  },
  {
    title: "Hosting",
    icon: Users,
    basic: "Invite people and track who’s coming.",
    features: ["hosting", "hosting_coordination"],
  },
  {
    title: "Schedules & plans",
    icon: CalendarDays,
    basic: "Plan an outing or repeat a single Beacon.",
    features: ["agendas", "agenda_coordination", "preparation"],
  },
  {
    title: "Timer",
    icon: Timer,
    basic: "Run a timer or take a study break.",
    features: ["focus_sequences", "focus_groups"],
  },
  {
    title: "Teams & scores",
    icon: Trophy,
    basic: "Keep score for a friendly game.",
    features: ["team_presets", "score_rounds", "team_rotation"],
  },
  {
    title: "Journal",
    icon: BookOpen,
    basic: "Write down what happened.",
    features: [
      "journal_formatting",
      "journal_templates",
      "journal_reflections",
    ],
  },
  {
    title: "Memories",
    icon: Images,
    basic: "Share photos from a meetup.",
    features: ["memory_collections", "afterglow"],
  },
  {
    title: "Votes & draws",
    icon: Vote,
    basic: "Vote on a plan or pick at random.",
    features: ["council_presets", "council_readiness", "council_workflows"],
  },
  {
    title: "Library & style",
    icon: Palette,
    basic: "Save templates and choose a cover.",
    features: ["library_organization", "appearance", "layouts"],
  },
];

const tiers = ["free", "plus", "pro"] as const;
const limits = [
  ["Personal Beacon templates", "Beacon templates", "beaconTemplates"],
  ["Personal Plan templates", "Plan templates", "planTemplates"],
  ["Included Boosts", "Boosts", "squadBoosts"],
  ["Multi-Beacon repeats", "Repeat a full plan", "multiBeaconRecurrence"],
] as const;

function BenefitGuide({ guide, initial }: { guide: Guide; initial: boolean }) {
  const { data } = useBeacon();
  const { colors, styles } = useTheme();
  const [open, setOpen] = useState(initial);
  const { title, icon: Icon, features, basic } = guide;
  return (
    <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          minHeight: 50,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <Icon size={18} color={open ? colors.primary : colors.muted} />
        <Text style={[styles.label, { flex: 1, fontSize: 15, lineHeight: 21 }]}>
          {title}
        </Text>
        {open ? (
          <ChevronUp size={18} color={colors.primary} />
        ) : (
          <ChevronDown size={18} color={colors.muted} />
        )}
      </Pressable>
      {open && (
        <View style={{ paddingBottom: 16, gap: 10 }}>
          <Text style={styles.muted}>Free · {basic}</Text>
          {(["plus", "pro"] as const).map((tier) => (
            <View key={tier} style={{ flexDirection: "row", gap: 12 }}>
              <Text
                style={[styles.label, { minWidth: 42, color: colors.primary }]}
              >
                {tier === "plus" ? "Plus" : "Pro"}
              </Text>
              <View style={{ flex: 1, gap: 6 }}>
                {features
                  .filter((key) => premiumFeatures[key].tier === tier)
                  .map((key) => {
                    const access = resolvePremiumFeature(data, key);
                    return (
                      <Text
                        key={key}
                        testID={`benefit-${key}`}
                        style={[styles.body, { fontSize: 14, lineHeight: 20 }]}
                      >
                        {premiumFeatures[key].label}
                        {premiumFeatures[key].scope === "personal" && (
                          <Text style={styles.muted}> · Personal</Text>
                        )}
                        {access.status !== "available" && (
                          <Text style={styles.muted}> · Coming soon</Text>
                        )}
                      </Text>
                    );
                  })}
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export default function PremiumScreen() {
  const { data, userId, demo } = useBeacon();
  const { styles, colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const { feature } = useLocalSearchParams<{ feature?: string }>();
  const active = guides.find((g) => g.features.some((key) => key === feature));
  const entitlement = resolvePersonalEntitlements(data, userId);
  const usage = personalTemplateUsage(data, userId);
  const narrow = width / fontScale < 300;
  const label = { flex: 1.55, minWidth: 0, paddingRight: 4 };
  const section = { gap: 8, paddingTop: 6 };
  const benefits = (
    <View style={section}>
      <Text accessibilityRole="header" style={styles.h2}>
        Beacon Tools
      </Text>
      <Txt muted>Pro includes all Plus tools.</Txt>
      {(active ? [active, ...guides.filter((g) => g !== active)] : guides).map(
        (g) => (
          <BenefitGuide key={g.title} guide={g} initial={active === g} />
        ),
      )}
    </View>
  );
  return (
    <Screen title="Membership" eyebrow="" compactHeader create={false}>
      <View style={{ gap: 14, paddingVertical: 4 }}>
        <PersonalMembershipSummary management />
        <View style={{ flexDirection: narrow ? "column" : "row", gap: 16 }}>
          {(
            [
              [
                "Beacon templates",
                usage.beacon_templates,
                entitlement.beaconTemplates,
              ],
              [
                "Plan templates",
                usage.plan_templates,
                entitlement.planTemplates,
              ],
            ] as const
          ).map(([name, used, limit]) => (
            <View key={name} style={{ flex: narrow ? undefined : 1, gap: 5 }}>
              <Text style={styles.muted}>{name}</Text>
              <Text testID={`premium-usage-${name}`} style={styles.label}>
                {used} / {limit ?? "Unlimited"}
              </Text>
              {limit !== null && (
                <View
                  style={{
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: colors.border,
                  }}
                >
                  <View
                    style={{
                      width: `${Math.min(100, (used / limit) * 100)}%`,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: colors.primary,
                    }}
                  />
                </View>
              )}
            </View>
          ))}
        </View>
        {!demo && !data.capabilities?.premium && (
          <Txt muted>We can’t check your membership right now.</Txt>
        )}
      </View>

      <View testID="premium-comparison" style={{ gap: 16 }}>
        {active && benefits}
        <View style={section}>
          <Text accessibilityRole="header" style={styles.h2}>
            Compare plans
          </Text>
          <Text style={styles.muted}>
            Monthly price preview · Purchases aren’t available yet.
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "stretch",
              marginTop: 4,
            }}
          >
            {!narrow && (
              <View style={[label, { justifyContent: "center" }]}>
                <Text style={styles.muted}>Per month</Text>
              </View>
            )}
            {tiers.map((tier, index) => (
              <View
                key={tier}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 8,
                  gap: 4,
                  borderRadius: 10,
                  backgroundColor:
                    entitlement.tier === tier
                      ? colors.primary + "18"
                      : "transparent",
                }}
              >
                <Text
                  style={[
                    styles.label,
                    {
                      fontSize: 14,
                      color:
                        entitlement.tier === tier ? colors.primary : colors.ink,
                    },
                  ]}
                >
                  {["Free", "Plus", "Pro"][index]}
                </Text>
                <Text
                  testID={`premium-price-${tier}`}
                  style={[styles.muted, { fontVariant: ["tabular-nums"] }]}
                >
                  {premiumCatalog[tier].price.split("/")[0]}
                </Text>
              </View>
            ))}
          </View>
          {limits.map(([name, short, field]) => (
            <View
              key={name}
              testID={`premium-benefit-${name}`}
              style={{
                borderTopWidth: 1,
                borderColor: colors.border,
                paddingTop: 9,
                gap: narrow ? 6 : 0,
                alignItems: narrow ? "stretch" : "center",
                flexDirection: narrow ? "column" : "row",
              }}
            >
              <Text style={[styles.muted, !narrow && label]}>{short}</Text>
              <View
                style={{ flexDirection: "row", flex: narrow ? undefined : 3 }}
              >
                {tiers.map((tier, index) => {
                  const value = premiumCatalog[tier][field];
                  const word =
                    value === null
                      ? "Unlimited"
                      : typeof value === "boolean"
                        ? value
                          ? "Yes"
                          : "No"
                        : String(value);
                  return (
                    <View
                      key={tier}
                      accessible
                      accessibilityLabel={`${["Free", "Plus", "Pro"][index]}, ${name}, ${word}`}
                      style={{
                        flex: 1,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {value === true ? (
                        <Check size={17} color={colors.primary} />
                      ) : (
                        <Text
                          style={[
                            styles.label,
                            {
                              fontSize: 14,
                              fontVariant: ["tabular-nums"],
                              color:
                                tier === entitlement.tier
                                  ? colors.primary
                                  : colors.ink,
                            },
                          ]}
                        >
                          {value === null ? "∞" : word}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
          <Text style={styles.muted}>∞ Unlimited templates</Text>
        </View>
        {!active && benefits}
      </View>

      <View style={section}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Zap size={18} color={colors.primary} />
          <Text accessibilityRole="header" style={[styles.h2, { flex: 1 }]}>
            Squad Boosts
          </Text>
        </View>
        <Txt>Pool 2 Boosts for Plus or 4 for Pro.</Txt>
        <Txt muted>
          Shared perks include Free members. Personal tools and template limits
          stay with your account.
        </Txt>
        {entitlement.squadBoostStatus === "available" ? (
          <PremiumBoostSummary />
        ) : (
          <Txt muted>Boosts aren’t available yet.</Txt>
        )}
      </View>
      {demo && (
        <View
          style={{
            borderTopWidth: 1,
            borderColor: colors.border,
            paddingTop: 16,
          }}
        >
          <DemoTierSelector />
        </View>
      )}
    </Screen>
  );
}
