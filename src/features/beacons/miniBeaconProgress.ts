export const miniBeaconBoostPrices = [100, 300, 850, 2200] as const;
export const miniBeaconMultipliers = [1, 2, 4, 8, 10] as const;

export const miniBeaconDailyLimit = 500;
export const miniBeaconGrowthTaps = 10;
export const miniBeaconMaxGrowthTaps = 90;

export function miniBeaconDay(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

export function miniBeaconRateUnits(lifetimeTaps: number, stage = 0) {
  const rank = Math.min(10, 1 + Math.floor(lifetimeTaps / miniBeaconGrowthTaps));
  return 12.6 * rank * miniBeaconMultipliers[Math.min(4, Math.max(0, stage - 1))];
}

export function miniBeaconBatchTenths(lifetimeTaps: number, count: number, stage = 0) {
  let tenths = 0;
  for (let tap = 0; tap < count; tap += 1)
    tenths += Math.round(10 * miniBeaconRateUnits(lifetimeTaps + tap, stage));
  return tenths;
}
