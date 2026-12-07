export const miniBeaconBoostPrices = [100, 300, 850, 2200] as const;
export const miniBeaconMultipliers = [1, 2, 4, 8, 10] as const;

export const miniBeaconDailyLimit = 500;
export const miniBeaconMilestones = [20, 100, 250, 500, 1000, 2500, 5000, 7500, 10000, 25000] as const;
export const miniBeaconShopTaps = miniBeaconMilestones[0];

export function miniBeaconGrowth(lifetimeTaps: number) {
  let progress = lifetimeTaps;
  for (const [rank, target] of miniBeaconMilestones.entries()) {
    if (progress < target) return { rank, progress, target, maxed: false };
    progress -= target;
  }
  return { rank: miniBeaconMilestones.length, progress: 1, target: 1, maxed: true };
}

export function miniBeaconDay(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

export function miniBeaconRateUnits(lifetimeTaps: number, stage = 0) {
  const { rank } = miniBeaconGrowth(lifetimeTaps);
  const base = rank === 0 ? 12.6 : 126 * rank;
  return Math.min(1260, base * miniBeaconMultipliers[Math.min(4, Math.max(0, stage - 1))]);
}

export function miniBeaconBatchTenths(lifetimeTaps: number, count: number, stage = 0) {
  let tenths = 0;
  for (let tap = 0; tap < count; tap += 1)
    tenths += Math.round(10 * miniBeaconRateUnits(lifetimeTaps + tap, stage));
  return tenths;
}

export function miniBeaconTapUnits(lifetimeTaps: number, count: number, stage: number, remainder: number) {
  return Array.from({ length: count }, (_, index) => {
    remainder += Math.round(10 * miniBeaconRateUnits(lifetimeTaps + index, stage));
    const units = Math.floor(remainder / 10);
    remainder %= 10;
    return units;
  });
}
