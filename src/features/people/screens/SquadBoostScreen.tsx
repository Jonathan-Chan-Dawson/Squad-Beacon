import { squadBenefitProgress } from "@/src/features/profile/premiumPresentation";
import { SegmentedControl } from "@/src/shared/design-system";
import { ThemedSwitch } from "@/src/shared/ThemedSwitch";
import { useNow } from "@/src/shared/useNow";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import {
  Sparkles,
  Users,
  FlaskConical,
  Eye,
  Clock3,
  Zap,
} from "lucide-react-native";
import { useBeacon } from "@/src/shared/store";
import { Action, Button, Field, Screen, Txt, useTheme } from "@/src/shared/ui";
import {
  resolvePremiumFeature,
  resolveSquadEntitlements,
} from "@/src/shared/entitlements";
import { boostBalance } from "../squadBoosts";
import { PlanChoice } from "@/src/features/plans/PlanPresentation";
import { canViewProfile } from "@/src/features/profile/privacy";
const level = (count: number, tier: string) =>
  tier === "pro"
    ? "Pro Squad"
    : tier === "plus"
      ? "Plus Squad"
      : count === 1
        ? "Supported"
        : "Free Squad";
export function SquadBoostLink({
  squadId,
  showSquadName = false,
}: {
  squadId: string;
  showSquadName?: boolean;
}) {
  const { data, userId } = useBeacon();
  const { semanticColors: colors, styles } = useTheme();
  if (
    !data.squad_members.some(
      (m) => m.squad_id === squadId && m.user_id === userId,
    )
  )
    return null;
  const e = squadBenefitProgress(data, squadId);
  return (
    <View
      testID="squad-benefits-summary"
      style={{ gap: 6, paddingVertical: showSquadName ? 3 : 12 }}
    >
      <PlanChoice
        title={
          showSquadName
            ? (data.squads.find((s) => s.id === squadId)?.name ?? "Squad")
            : `Squad Benefits · ${e.tier === "free" ? "Free" : e.tier === "plus" ? "BEACON+ Shared · Plus" : "BEACON+ Shared · Pro"}`
        }
        detail={
          e.supported ? e.progressLabel : "Shared Squad benefits · Coming soon"
        }
        icon={Sparkles}
        onPress={() =>
          router.push(
            `/squad-boosts?squadId=${encodeURIComponent(squadId)}` as Href,
          )
        }
      />
      {e.supported && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Squad Boost progress"
          accessibilityValue={{
            min: 0,
            max: e.target,
            now: Math.min(e.total, e.target),
            text: e.progressLabel,
          }}
          style={{
            height: 5,
            borderRadius: 3,
            backgroundColor: colors.border,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 5,
              width: `${e.fraction * 100}%`,
              backgroundColor: colors.accent,
            }}
          />
        </View>
      )}
      {!showSquadName && (
        <Text style={styles.muted}>
          {e.tier === "free"
            ? "Pool Boosts to share advanced tools with your Squad."
            : e.tier === "plus"
              ? "Shared Plus tools are included for eligible Squad Beacons."
              : "Shared Pro coordination is included for eligible Squad Beacons."}
        </Text>
      )}
      {e.grace_until && (
        <Txt muted>
          Grace period · current {e.tier === "pro" ? "Pro" : "Plus"} benefits
          remain until {new Date(e.grace_until).toLocaleString()}.{" "}
          {e.progressLabel}.
        </Txt>
      )}
      {!showSquadName && e.simulated && (
        <Txt muted>Demo simulation · no real Boost allocation</Txt>
      )}
    </View>
  );
}
export default function SquadBoostScreen() {
  const { data, userId } = useBeacon();
  const { squadId } = useLocalSearchParams<{ squadId?: string }>();
  const [query, setQuery] = useState("");
  const joined = data.squads.filter(
    (s) =>
      !s.archived_at &&
      data.squad_members.some(
        (m) => m.squad_id === s.id && m.user_id === userId,
      ),
  );
  const matches = joined.filter((s) =>
    s.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const squad = joined.find((s) => s.id === squadId);
  return (
    <Screen
      title={squad ? `Boost ${squad.name}` : "Squad Boosts"}
      compactHeader
      eyebrow=""
      create={false}
    >
      {squad ? (
        <BoostManagement squadId={squad.id} />
      ) : squadId ? (
        <Txt>This Squad is unavailable to this account.</Txt>
      ) : (
        <>
          <Txt muted>
            Choose a Squad to share tools. Your own plan stays the same.
          </Txt>
          {data.is_demo && (
            <Txt muted>Demo simulation · no real Boost allocation</Txt>
          )}
          <Field
            label="Find your Squad"
            value={query}
            onChangeText={setQuery}
          />
          {!!joined.length && !matches.length && (
            <Txt muted>No matching Squads. Try another name.</Txt>
          )}
          {matches.slice(0, 20).map((s) => (
            <SquadBoostLink key={s.id} squadId={s.id} showSquadName />
          ))}
          {!joined.length && (
            <Txt muted>Join a Squad to contribute a Boost.</Txt>
          )}
        </>
      )}
    </Screen>
  );
}
function BoostManagement({ squadId }: { squadId: string }) {
  const now = useNow();
  const { data, userId, act } = useBeacon();
  const { styles, colors } = useTheme();
  const balance = boostBalance(data, userId),
    e = resolveSquadEntitlements(data, squadId);
  const [named, setNamed] = useState(true);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [privacyError, setPrivacyError] = useState("");
  const own = (data.boost_allocations ?? []).filter(
    (b) => b.squad_id === squadId && b.owner_id === userId && !b.released_at,
  );
  const showName = own.length ? own.some((boost) => !boost.hidden) : named;
  const cooling = (data.boost_allocations ?? []).filter(
    (b) =>
      b.owner_id === userId &&
      b.released_at &&
      Date.parse(b.available_at ?? "") >
        (data.is_demo && data.demo_boost_clock
          ? Date.parse(data.demo_boost_clock)
          : now),
  );
  const contributors =
    data.squad_premium?.find((s) => s.squad_id === squadId)?.contributors ?? [];
  const grouped = new Map<string, number>();
  contributors.forEach((c) =>
    grouped.set(
      c.user_id ?? "anonymous",
      (grouped.get(c.user_id ?? "anonymous") ?? 0) + 1,
    ),
  );
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 12, paddingVertical: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Zap size={23} color={colors.primary} />
          <Text style={styles.h2}>{level(e.total, e.tier)}</Text>
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: "row", gap: 5 }}
        >
          {Array.from({ length: 5 }, (_, index) => (
            <View
              key={index}
              style={{
                flex: 1,
                height: 6,
                borderRadius: 3,
                backgroundColor:
                  index < e.total ? colors.primary : colors.border,
              }}
            />
          ))}
        </View>
        <Txt>
          {e.total}/5 active Boosts · {Math.max(0, 5 - e.total)} open slots
        </Txt>
        <Txt muted>
          {e.total >= 4
            ? "Pro shared tools unlocked"
            : e.total >= 2
              ? `${e.total}/4 toward Pro`
              : `${e.total}/2 toward Plus`}
        </Txt>
        {e.grace_until && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Clock3 size={16} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Txt muted>
                Grace benefits until {new Date(e.grace_until).toLocaleString()}.
              </Txt>
            </View>
          </View>
        )}
      </View>
      <View
        style={{
          gap: 14,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 24,
        }}
      >
        <Text style={styles.h2}>Shared benefits</Text>
        <View testID="boost-benefits-grid">
          {(
            [
              { title: "Supported", count: "1", tools: [] },
              {
                title: "Plus",
                count: "2–3",
                tools: [
                  "checklist_details",
                  "focus_sequences",
                  "memory_collections",
                ],
              },
              {
                title: "Pro",
                count: "4–5",
                tools: ["preparation", "focus_groups", "afterglow"],
              },
            ] as const
          ).map(({ title, count, tools }) => {
            const current =
              level(e.total, e.tier) ===
              (title === "Supported" ? title : title + " Squad");
            const benefits = tools
              .filter(
                (key) =>
                  resolvePremiumFeature(data, key).status === "available",
              )
              .map(
                (key) =>
                  ({
                    checklist_details: "Assignments and due dates",
                    focus_sequences: "focus sequences",
                    memory_collections: "albums",
                    preparation: "Plan preparation",
                    focus_groups: "group timers",
                    afterglow: "recaps across Beacons",
                  })[key],
              );
            return (
              <View
                key={title}
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  gap: 12,
                  paddingVertical: 10,
                  borderTopWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Text
                  style={[
                    styles.label,
                    {
                      minWidth: 32,
                      color: current ? colors.primary : colors.muted,
                    },
                  ]}
                >
                  {count}
                </Text>
                <View style={{ flex: 1, gap: 3 }}>
                  <View
                    style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}
                  >
                    <Text style={styles.label}>{title}</Text>
                    {current && (
                      <Text style={[styles.muted, { color: colors.primary }]}>
                        Current
                      </Text>
                    )}
                  </View>
                  <Txt muted>
                    {!tools.length
                      ? "Recognition for your Squad"
                      : benefits.length
                        ? benefits.join(" · ")
                        : "Tools coming soon"}
                  </Txt>
                </View>
              </View>
            );
          })}
        </View>
      </View>
      <View
        style={{
          gap: 14,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 24,
        }}
      >
        <Txt>Your contributions · {own.length}</Txt>
        <Txt muted>
          {balance.available} available · {balance.allocated} allocated ·{" "}
          {balance.cooling} cooling down
        </Txt>
        {!data.is_demo && !data.capabilities?.squad_boosts ? (
          <Txt muted>Boosts aren’t available for this Squad yet.</Txt>
        ) : (
          <>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <Eye size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Txt>Show contributor name</Txt>
                <Txt muted>Visible to eligible Squad members</Txt>
              </View>
              <ThemedSwitch
                accessibilityLabel="Show contributor name"
                value={showName}
                disabled={savingPrivacy}
                onValueChange={async (value) => {
                  setNamed(value);
                  if (!own.length) return;
                  setSavingPrivacy(true);
                  setPrivacyError("");
                  try {
                    for (const boost of own) {
                      if (boost.hidden === value)
                        await act("set_boost_privacy", {
                          id: boost.id,
                          hidden: !value,
                        });
                    }
                  } catch (error) {
                    setPrivacyError(
                      error instanceof Error
                        ? error.message
                        : "Could not update visibility.",
                    );
                  } finally {
                    setSavingPrivacy(false);
                  }
                }}
              />
            </View>
            {!!privacyError && (
              <Text accessibilityRole="alert" style={styles.error}>
                {privacyError}
              </Text>
            )}
            {!balance.available && balance.allowance > 0 && (
              <Txt muted>
                All your Boosts are in use or waiting to transfer.
              </Txt>
            )}
            {e.total >= 5 && <Txt muted>This Squad has all 5 Boosts.</Txt>}
            <Action
              title="Contribute one Boost"
              disabled={savingPrivacy || !balance.available || e.total >= 5}
              run={() =>
                act("assign_boost", { squad_id: squadId, hidden: !showName })
              }
            />
            {own.length > 0 && (
              <>
                <Action
                  compact
                  secondary
                  title="Withdraw one Boost"
                  run={() =>
                    act("withdraw_boost", { id: own[own.length - 1].id })
                  }
                />
              </>
            )}
            {!balance.allowance && (
              <Button
                compact
                secondary
                title="Included Boosts · Premium"
                onPress={() => router.push("/settings/premium" as Href)}
              />
            )}
            <Txt muted>
              Withdrawal starts a 72-hour transfer wait for that slot. Your
              Squad may retain its level temporarily during grace.
            </Txt>
          </>
        )}
        {cooling.map((b) => (
          <Txt key={b.id} muted>
            Slot available {new Date(b.available_at!).toLocaleString()}
          </Txt>
        ))}
      </View>
      {grouped.size > 0 && (
        <View
          style={{
            gap: 14,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            paddingTop: 24,
          }}
        >
          <Txt>Contributors</Txt>
          {[...grouped].map(([id, count]) => {
            const person = data.profiles.find((p) => p.id === id);
            const name =
              id === userId
                ? "You"
                : person && userId && canViewProfile(data, person, userId)
                  ? person.name
                  : "Anonymous member";
            return (
              <Txt key={id} muted>
                {name} · {count} Boost{count === 1 ? "" : "s"}
              </Txt>
            );
          })}
        </View>
      )}
      <DemoSquadBoostSelector squadId={squadId} />
    </View>
  );
}
export function PremiumBoostSummary() {
  const { data, userId } = useBeacon();
  const b = boostBalance(data, userId);
  const active = (data.boost_allocations ?? []).filter(
    (b) => b.owner_id === userId && !b.released_at,
  );
  return (
    <View style={{ gap: 8 }}>
      {!!b.cooling && <Txt muted>{b.cooling} waiting to transfer</Txt>}
      {[...new Set(active.map((b) => b.squad_id))]
        .filter((id): id is string => !!id)
        .map((id) => (
          <Txt key={id} muted>
            {data.squads.find((s) => s.id === id)?.name ?? "Former Squad"}
          </Txt>
        ))}
      <PlanChoice
        title="Manage Boosts"
        detail={
          b.allowance
            ? `${b.allocated} assigned · ${b.available} available`
            : "See your Squads’ shared benefits"
        }
        icon={Users}
        onPress={() => router.push("/squad-boosts" as Href)}
      />
    </View>
  );
}
export function DemoSquadBoostSelector({ squadId }: { squadId?: string }) {
  const { data, demo, userId, act } = useBeacon();
  const [open, setOpen] = useState(false),
    [selected, setSelected] = useState(squadId ?? ""),
    [query, setQuery] = useState("");
  if (!demo) return null;
  const squads = data.squads.filter((s) =>
    data.squad_members.some((m) => m.squad_id === s.id && m.user_id === userId),
  );
  const id = squadId || selected || squads[0]?.id;
  const current = id ? resolveSquadEntitlements(data, id) : null;
  return (
    <View style={{ gap: 8 }}>
      <PlanChoice
        title="Simulate Squad Boosts"
        detail="Preview shared perks and grace periods"
        icon={FlaskConical}
        expanded={open}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <Txt>Simulated Squad entitlement</Txt>
          {!squadId && (
            <>
              <Field
                label="Find demo Squad"
                value={query}
                onChangeText={setQuery}
              />
              {squads
                .filter((s) =>
                  s.name.toLowerCase().includes(query.toLowerCase()),
                )
                .slice(0, 8)
                .map((s) => (
                  <PlanChoice
                    key={s.id}
                    title={s.name}
                    detail="Preview this Squad"
                    icon={Users}
                    selected={id === s.id}
                    onPress={() => setSelected(s.id)}
                  />
                ))}
            </>
          )}
          <Txt muted>
            {squads.find((s) => s.id === id)?.name ?? "Choose a Squad"} ·{" "}
            {current ? level(current.total, current.tier) : ""}
          </Txt>
          {id && (
            <SegmentedControl
              shape="panel"
              accessibilityLabel="Demo Squad Boost total"
              options={["0", "1", "2", "3", "4", "5"].map((value) => ({
                value,
                label: value,
                accessibilityLabel: `Demo Squad Boost total: ${value}`,
              }))}
              value={String(current?.total ?? 0)}
              onChange={(v) => {
                void act("demo_squad_boost_total", {
                  squad_id: id,
                  total: Number(v),
                }).catch(() => undefined);
              }}
            />
          )}
          <Action
            compact
            secondary
            title="Simulate grace expiry"
            run={() => act("demo_expire_boost_grace")}
          />
          <Txt muted>
            Demo only. Totals do not allocate personal Boosts. Contributing or
            withdrawing clears that Squad’s override.
          </Txt>
        </>
      )}
    </View>
  );
}
