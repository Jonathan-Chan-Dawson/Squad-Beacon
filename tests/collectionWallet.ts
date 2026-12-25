import { guestIds, type guestDatabase } from "./guestDatabase";

/** Local PGlite only. Earn the actual unlock with two tap batches. */
export async function prepareCollectionWallet(
  { db, role }: Pick<Awaited<ReturnType<typeof guestDatabase>>, "db" | "role">,
  coins: number,
) {
  const viewer = guestIds.host;
  await role("root", viewer);
  await db.exec("update private.beacon_coin_policy set purchases_enabled=true");
  await db.query("insert into private.beacon_coin_ledger(owner_id,kind,source,amount) values ($1,'tap','fixture',$2)",
    [viewer, coins * 12600]);
  await role("authenticated", viewer);
  const { rows } = await db.query<{ week: string }>(
    "select public.beacon_rewards($1)->'clicker'->>'week' as week", [viewer]);
  for (let batch = 0; batch < 2; batch++) {
    await role("root", viewer);
    await db.query("update private.beacon_reward_clicker set tokens=12 where owner_id=$1", [viewer]);
    await role("authenticated", viewer);
    await db.query("select public.beacon_rewards($1,'tap',$2)", [
      viewer, JSON.stringify({ week: rows[0].week, taps: 10, request_id: crypto.randomUUID() }),
    ]);
  }
}
