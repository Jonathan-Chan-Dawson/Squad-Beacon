import { miniBeaconBatchTenths, miniBeaconBoostPrices, miniBeaconDailyLimit, miniBeaconDay, miniBeaconGrowth, miniBeaconShopTaps, miniBeaconTapUnits, miniBeaconMultipliers, miniBeaconRateUnits } from "@/src/features/beacons/miniBeaconProgress";
import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect, type Href } from "expo-router";
import { randomUUID } from "expo-crypto";
import { LockKeyhole, RadioTower, Store } from "lucide-react-native";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  demoCoinScale,
  demoRewardActions,
} from "@/src/features/beacons/demoRewards";
import { getRewardLook, priceText } from "@/src/features/beacons/rewardLooks";
import { Dialog } from "@/src/shared/Dialogs";
import { useReducedMotion } from "@/src/shared/design-system";
import { useNow } from "@/src/shared/useNow";
import { useBeacon } from "@/src/shared/store";
import { supabase } from "@/src/shared/supabase";
import { Button, Txt, useTheme } from "@/src/shared/ui";
import { miniBeaconNoteForTap, type MiniBeaconNote } from "../miniBeaconNotes";

type Clicker = {
  week: string;
  stage: number;
  starter_taps?: number;
  remaining: number;
  reset_at?: string;
  tap_period?: "day";
  taps_per_coin: number;
  rate_units?: number;
  lifetime_taps?: number;
  growth_curve?: "milestones";
  next_price: number | null;
  next_rate: number | null;
};
type Wallet = {
  balance: number;
  coin_scale: number;
  purchases_enabled: boolean;
  shop_unlocked?: boolean;
  clicker: Clicker;
  tap_receipt?: { coin_units: number; tap_units?: number[] | null } | null;
};
type TapBatch = { request_id: string; week: string; taps: number };
const batchDelay = 150;
const maxBatch = 12;

type MiniBeaconProps = {
  xp?: number;
  onEasterEgg?: (note: MiniBeaconNote) => void;
};

export function MiniBeaconControls(props: MiniBeaconProps) {
  const { userId, viewerEpoch, demo } = useBeacon();
  return <OwnerMiniBeacon key={`${userId}:${viewerEpoch}:${demo}`} {...props} />;
}

function OwnerMiniBeacon({ xp, onEasterEgg }: MiniBeaconProps) {
  const { userId, demo, data, act, getViewerEpoch } = useBeacon();
  const { semanticColors: colors, styles, tokens } = useTheme();
  const [wallet, setWallet] = useState<Wallet>();
  const [notice, setNotice] = useState("");
  const [info, setInfo] = useState(false);
  const [confirmUpgrade, setConfirmUpgrade] = useState(false);
  const [busy, setBusy] = useState(false);
  const [needsRetry, setNeedsRetry] = useState(false);
  const [earnings, setEarnings] = useState<{ id: number; units: number; delay: number }[]>([]);
  const earningId = useRef(0);
  const noteTaps = useRef(0);
  useEffect(() => {
    if (!notice) return;
    const hide = setTimeout(() => setNotice(""), 3600);
    return () => clearTimeout(hide);
  }, [notice]);
  const current = useRef<Wallet | undefined>(undefined);
  const queued = useRef(0);
  const today = miniBeaconDay(useNow());
  const demoDay = useRef(data.demo_rewards?.tapDay ?? miniBeaconDay());
  const demoRemainder = useRef(data.demo_rewards?.tapRemainder ?? 0);
  const demoTapCount = useRef(data.demo_rewards?.taps ?? 0);
  const demoLifetime = useRef(data.demo_rewards?.lifetimeTaps ?? data.demo_rewards?.taps ?? 0);
  const demoStage = useRef(data.demo_rewards?.stage ?? 0);
  const demoStarter = useRef((data.demo_rewards?.stage ?? 0) === 0);
  const pending = useRef<TapBatch | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const activeRequest = useRef<AbortController | undefined>(undefined);
  const attempts = useRef(0);
  const nextBatchAt = useRef(0);
  const active = useRef(true);
  const flight = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      if (timer.current) clearTimeout(timer.current);
      activeRequest.current?.abort();
    };
  }, []);

  const showEarnings = useCallback((units: number[]) => {
    const entries = units.filter((value) => value > 0).map((value, index) => ({
      id: ++earningId.current, units: value, delay: index * 48,
    }));
    if (entries.length) setEarnings((previous) => [...previous, ...entries].slice(-30));
  }, []);
  const removeEarning = useCallback((id: number) => {
    setEarnings((previous) => previous.filter((entry) => entry.id !== id));
  }, []);

  const send = useCallback(
    async (
      action: "view" | "tap" | "upgrade",
      args: Record<string, string | number> = {},
    ) => {
      if (!userId || demo || !supabase || flight.current) return "skipped";
      const epoch = getViewerEpoch();
      flight.current = true;
      if (action !== "tap") setBusy(true);
      const controller = new AbortController();
      activeRequest.current = controller;
      const deadline = setTimeout(() => controller.abort(), 8000);
      try {
        const {
          data: response,
          error,
          status,
        } = await supabase
          .rpc("beacon_rewards", {
            p_viewer: userId,
            p_action: action,
            p_args: { ...args, format: "mini" },
          })
          .abortSignal(controller.signal);
        if (!active.current || epoch !== getViewerEpoch()) return "skipped";
        if (error) {
          const uncertain =
            controller.signal.aborted || status === 0 || status >= 500;
          if (uncertain) {
            setNotice("Couldn’t sync Mini Beacon. Try again.");
            return "retry";
          }
          if (
            action === "tap" &&
            error.message.startsWith("Refresh Mini Beacon")
          ) {
            current.current = undefined;
            setWallet(undefined);
          }
          setNotice(error.message);
          return "rejected";
        }
        const next = response as Wallet;
        if (!next?.clicker || typeof next.balance !== "number") {
          setNotice("Mini Beacon couldn’t load. Try again.");
          return "rejected";
        }
        const previous = current.current;
        current.current = next;
        setWallet(next);
        if (action === "tap" && previous) {
          const unlocked =
            previous.clicker.stage === 0 && next.clicker.stage >= 1;
          const gained =
            next.tap_receipt?.coin_units ??
            Math.max(0, next.balance - previous.balance);
          showEarnings(next.tap_receipt?.tap_units ?? [gained]);
          setNotice(
            unlocked
              ? "Shop unlocked! Use your Coins to customize your experience."
              : "",
          );
        } else if (action === "upgrade") setNotice("Mini Beacon upgraded.");
        return "ok";
      } catch {
        if (active.current && epoch === getViewerEpoch()) {
          setNotice("Couldn’t sync Mini Beacon. Try again.");
        }
        return "retry";
      } finally {
        clearTimeout(deadline);
        activeRequest.current = undefined;
        flight.current = false;
        if (action !== "tap" && active.current && epoch === getViewerEpoch())
          setBusy(false);
      }
    },
    [demo, getViewerEpoch, showEarnings, userId],
  );

  const flush = useCallback(
    async function sendBatch() {
      if (timer.current) clearTimeout(timer.current);
      timer.current = undefined;
      if (
        !active.current ||
        flight.current ||
        (!queued.current && !pending.current)
      )
        return;
      const epoch = getViewerEpoch();
      if (demo) {
        const day = miniBeaconDay();
        if (demoDay.current !== day) {
          demoDay.current = day;
          demoTapCount.current = 0;
        }
        const taps = Math.min(queued.current, miniBeaconDailyLimit - demoTapCount.current);
        queued.current = 0;
        if (!taps) return;
        try {
          await act(demoRewardActions.tap, { taps });
          if (!active.current || epoch !== getViewerEpoch()) return;
          const earnings = miniBeaconBatchTenths(demoLifetime.current, taps, demoStage.current) + demoRemainder.current;
          showEarnings(miniBeaconTapUnits(demoLifetime.current, taps, demoStage.current, demoRemainder.current));
          demoRemainder.current = earnings % 10;
          demoLifetime.current += taps;
          demoTapCount.current += taps;
          if (demoStarter.current && demoLifetime.current >= miniBeaconShopTaps) {
            demoStarter.current = false;
            setNotice("Shop unlocked!");
            demoStage.current = 1;
          }
        } catch {
          if (active.current && epoch === getViewerEpoch())
            setNotice("Couldn’t tap Mini Beacon. Try again.");
        }
        return;
      }
      const clicker = current.current?.clicker;
      if (!clicker) {
        setNeedsRetry(true);
        return;
      }
      if (!clicker.remaining) {
        queued.current = 0;
        pending.current = null;
        return;
      }
      if (pending.current?.week !== clicker.week) {
        pending.current = null;
        const taps = Math.min(maxBatch, queued.current, clicker.remaining);
        if (!taps) return;
        const wait = nextBatchAt.current - Date.now();
        if (wait > 0) {
          timer.current = setTimeout(() => void sendBatch(), wait);
          return;
        }
        queued.current -= taps;
        pending.current = {
          request_id: randomUUID(),
          week: clicker.week,
          taps,
        };
        // Allow the server's six-per-second tap allowance to recover between batches.
        nextBatchAt.current = Date.now() + Math.ceil((taps * 1000) / 6);
      }
      const result = await send("tap", pending.current);
      if (!active.current || epoch !== getViewerEpoch()) return;
      if (result === "retry") {
        if (attempts.current++ === 0) {
          timer.current = setTimeout(() => void sendBatch(), 700);
        } else {
          setNeedsRetry(true);
        }
        return;
      }
      if (result === "skipped") return;
      pending.current = null;
      attempts.current = 0;
      if (result !== "ok") {
        queued.current = 0;
        setNeedsRetry(true);
        return;
      }
      setNeedsRetry(false);
      if (active.current && queued.current && !timer.current)
        timer.current = setTimeout(() => void sendBatch(), batchDelay);
    },
    [act, demo, getViewerEpoch, send, showEarnings],
  );

  const sync = useCallback(async () => {
    const result = await send("view");
    if (!active.current || result === "skipped") return;
    setNeedsRetry(result !== "ok");
    if (result === "ok") await flush();
  }, [flush, send]);

  useFocusEffect(
    useCallback(() => {
      if (!demo && !pending.current) void sync();
    }, [demo, sync]),
  );

  const demoWallet =
    demo && data.is_demo && data.viewer_id === userId
      ? data.demo_rewards
      : undefined;
  const clicker = wallet?.clicker;
  const demoTapsToday = !demoWallet?.tapDay || demoWallet.tapDay === today ? demoWallet?.taps ?? 0 : 0;
  const remaining = demo
    ? Math.max(0, miniBeaconDailyLimit - demoTapsToday)
    : (clicker?.remaining ?? 0);
  const stage = demo ? (demoWallet?.stage ?? 0) : clicker?.stage;
  const shopUnlocked = demo
    ? stage !== 0
    : (wallet?.shop_unlocked ?? (stage != null && stage >= 1));
  const coinScale = wallet?.coin_scale ?? demoCoinScale;
  const lifetimeTaps = demo
    ? demoWallet?.lifetimeTaps ?? demoWallet?.taps ?? 0
    : clicker?.growth_curve === "milestones" ? clicker.lifetime_taps : undefined;
  const growth = miniBeaconGrowth(lifetimeTaps ?? 0);
  const ringProgress = lifetimeTaps == null
    ? remaining / miniBeaconDailyLimit
    : growth.progress / growth.target;
  const nextGrowthRate = miniBeaconRateUnits((lifetimeTaps ?? 0) + growth.target - growth.progress);
  const rate = demo
    ? miniBeaconRateUnits(demoWallet?.lifetimeTaps ?? demoWallet?.taps ?? 0, stage)
    : clicker?.rate_units ?? (clicker ? coinScale / clicker.taps_per_coin : 126);
  const nextPrice = demo
    ? miniBeaconBoostPrices[(stage ?? 0) - 1] * coinScale
    : clicker?.next_price;
  const balance = demo ? demoWallet?.balance ?? 0 : wallet?.balance ?? 0;
  const nextMultiplier = miniBeaconMultipliers[stage ?? 0];
  const look = userId
    ? getRewardLook(data.equipped_looks?.[userId]?.ring)
    : undefined;
  const size = 28;
  const touchSize = Platform.OS === "android" ? 48 : 44;
  const targetStyle = {
    width: touchSize,
    height: touchSize,
    alignItems: "center",
    justifyContent: "center",
  } as const;
  const circleStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  } as const;
  const tap = () => {
    const allowanceReset = !demo && clicker?.reset_at && Date.parse(clicker.reset_at) <= Date.now();
    if (allowanceReset && !flight.current && !pending.current) {
      queued.current = Math.min(maxBatch, queued.current + 1);
      void sync();
      return;
    }
    if ((demo || wallet) && !remaining) {
      setInfo(true);
      return;
    }
    const note = miniBeaconNoteForTap(++noteTaps.current);
    if (note) onEasterEgg?.(note);
    if (queued.current < maxBatch) {
      queued.current += 1;

    }
    if (!demo && !current.current && !flight.current) {
      void sync();
    } else if (!timer.current && !flight.current) {
      attempts.current = 0;
      timer.current = setTimeout(() => void flush(), batchDelay);
    }
  };
  const close = () => {
    setInfo(false);
    setConfirmUpgrade(false);
  };
  const goToShop = () => router.navigate("/beacon-shop" as Href);

  return (
    <View
      testID="profile-status-rewards"
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexShrink: 0,
        zIndex: 1,
      }}
    >
      <Text
        testID="profile-beacon-xp"
        accessibilityLabel={xp == null ? "Beacon Score unavailable" : "Beacon Score, " + xp.toLocaleString() + " XP"}
        style={[styles.label, { color: colors.accent, fontSize: 12, fontVariant: ["tabular-nums"] }]}
      >
        {xp == null ? "—" : xp.toLocaleString()} XP
      </Text>
      {shopUnlocked ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Shop"
          onPress={goToShop}
          style={({ pressed }) => [
            targetStyle,
            { opacity: pressed ? 0.65 : 1 },
          ]}
        >
          <View
            testID="profile-shop-face"
            style={[
              circleStyle,
              { borderWidth: 1, borderColor: colors.border },
            ]}
          >
            <Store color={colors.accent} size={14} />
          </View>
        </Pressable>
      ) : (
        <View accessible accessibilityLabel="Shop locked until 20 rewarded taps" style={targetStyle}>
          <View testID="profile-shop-locked" style={circleStyle}>
            <LockKeyhole color={colors.textSecondary} size={14} />
          </View>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tap Mini Beacon"
        accessibilityHint="Press and hold for Mini Beacon details."
        accessibilityState={{ busy: !demo && !wallet && !needsRetry }}
        accessibilityActions={[{ name: "details", label: "About Mini Beacon" }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === "details") setInfo(true);
        }}
        {...(Platform.OS === "web"
          ? {
              onContextMenu: (event: { preventDefault(): void }) => {
                event.preventDefault();
                setInfo(true);
              },
            }
          : {})}
        onPress={tap}
        onLongPress={() => setInfo(true)}
        style={({ pressed }) => [
          targetStyle,
          { transform: [{ scale: pressed ? 0.92 : 1 }] },
        ]}
      >
        <View testID="profile-mini-beacon-face" style={circleStyle}>
          <Svg
            pointerEvents="none"
            width={size}
            height={size}
            style={{ position: "absolute" }}
          >
            <Circle
              cx={14}
              cy={14}
              r={13}
              stroke={colors.border}
              strokeWidth={1.5}
              fill="none"
            />
            {ringProgress > 0 && (
              <Circle
                cx={14}
                cy={14}
                r={13}
                stroke={look?.color ?? colors.accent}
                strokeWidth={1.5}
                fill="none"
                strokeDasharray={[82 * ringProgress, 82]}
                transform="rotate(-90 14 14)"
              />
            )}
          </Svg>
          <RadioTower color={colors.accent} size={14} />
        </View>
      </Pressable>
      {earnings.map((entry) => (
        <FloatingCoins key={entry.id} {...entry} amount={priceText(entry.units, coinScale)} onDone={removeEarning} />
      ))}
      {!!notice && !info && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: touchSize - 2,
            right: 0,
            maxWidth: 214,
            minWidth: 94,
            borderRadius: tokens.radius.sm,
            backgroundColor: colors.surfaceRaised,
            paddingHorizontal: 8,
            paddingVertical: 5,
          }}
        >
          <Text accessibilityLiveRegion="polite" style={styles.label}>
            {notice}
          </Text>
        </View>
      )}
      <Dialog title="Mini Beacon" visible={info} onClose={close}>
        <View style={{ gap: tokens.space.sm }}>
          <Txt muted>Beacon Coins and Shop are in beta.</Txt>
          <Txt>Tap to earn Coins. Your rate grows automatically.</Txt>
          {stage === 0 && lifetimeTaps == null && (
            <Txt muted>
              {lifetimeTaps ?? clicker?.starter_taps ?? 0} /
              20 rewarded taps to open Shop
            </Txt>
          )}
          {(clicker || demo) && (
            <>
              <Txt muted>
                {priceText(rate, coinScale)} Coins per tap · {remaining}{" "}
                rewarded taps left {demo || clicker?.tap_period === "day" ? "today" : "this week"}
              </Txt>
              {lifetimeTaps != null && (
                <View style={{ gap: tokens.space.xs }}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: tokens.space.xs }}>
                    <Text style={styles.label}>{growth.maxed ? "Base rate maxed" : !shopUnlocked ? "Shop unlock" : "Next base rate"}</Text>
                    {!growth.maxed && <Text style={styles.muted}>{growth.progress.toLocaleString()} / {growth.target.toLocaleString()} taps</Text>}
                  </View>
                  <View
                    accessibilityRole="progressbar"
                    accessibilityLabel="Tap earnings progress"
                    accessibilityValue={{ min: 0, max: growth.target, now: growth.progress, text: growth.maxed ? "Base rate maxed" : undefined }}
                    style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: "hidden" }}
                  >
                    <View style={{ width: `${(growth.progress / growth.target) * 100}%`, height: "100%", backgroundColor: colors.accent }} />
                  </View>
                  {!growth.maxed && <Text style={styles.muted}>{priceText(nextGrowthRate, coinScale)} Coins per tap before boosts at the next milestone</Text>}
                </View>
              )}
              <Txt muted>
                {priceText(
                  demo ? (demoWallet?.balance ?? 0) : (wallet?.balance ?? 0),
                  wallet?.coin_scale ?? demoCoinScale,
                )}{" "}
                Coins
              </Txt>
            </>
          )}
          {look && <Txt muted>Equipped ring · {look.name}</Txt>}
          {(!clicker || needsRetry) && !demo && (
            <Button
              compact
              title={needsRetry ? "Retry Mini Beacon" : "Refresh Mini Beacon"}
              disabled={busy}
              onPress={() => {
                attempts.current = 0;
                if (clicker && needsRetry && pending.current) void flush();
                else void sync();
              }}
            />
          )}
          {shopUnlocked && (
            <Button
              compact
              secondary
              title="Browse looks in Shop"
              onPress={() => {
                close();
                goToShop();
              }}
            />
          )}
          {nextPrice != null && Number.isFinite(nextPrice) && (!demo || rate < coinScale / 10) && (demo || wallet?.purchases_enabled) && (
            <Button
              compact
              secondary
              title={`${confirmUpgrade ? "Confirm boost" : nextMultiplier ? `${nextMultiplier}× tap boost` : "Upgrade"} · ${priceText(nextPrice, coinScale)} Coins`}
              disabled={busy || balance < nextPrice}
              onPress={() => {
                if (!confirmUpgrade) return setConfirmUpgrade(true);
                setConfirmUpgrade(false);
                const args = { stage: (stage ?? 0) + 1, expected_price: nextPrice };
                if (demo) {
                  setBusy(true);
                  void act(demoRewardActions.upgrade, args).then(() => {
                    demoStage.current = args.stage;
                    setNotice("Tap boost equipped.");
                  }).catch(() => setNotice("Couldn’t apply the tap boost.")).finally(() => setBusy(false));
                } else {
                  void send("upgrade", args).then(() => flush());
                }
              }}
            />
          )}
          {!!notice && <Txt muted>{notice}</Txt>}
        </View>
      </Dialog>
    </View>
  );
}

function FloatingCoins({ id, amount, delay, onDone }: {
  id: number;
  amount: string;
  delay: number;
  onDone: (id: number) => void;
}) {
  const reducedMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      delay,
      duration: 780,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start(({ finished }) => { if (finished) onDone(id); });
    return () => animation.stop();
  }, [delay, id, onDone, progress]);
  return (
    <Animated.View
      testID="mini-beacon-tap-feedback"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{
        position: "absolute",
        right: (id % 3) * 16 - 4,
        top: -4,
        opacity: progress.interpolate({ inputRange: [0, 0.06, 0.48, 1], outputRange: [0, 1, 1, 0] }),
        transform: [{ translateY: reducedMotion ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [0, -48] }) }],
      }}
    >
      <Text style={{ color: "#E6AE45", fontWeight: "800", fontSize: 13, textShadowColor: "#37260E", textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } }}>
        +{amount}
      </Text>
    </Animated.View>
  );
}
