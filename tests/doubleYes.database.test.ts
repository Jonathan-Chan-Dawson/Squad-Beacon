import test from "node:test";
import assert from "node:assert/strict";
import { guestDatabase, guestIds } from "./guestDatabase";

test("Double Yes is private, reciprocal, reversible and limited to current friends", async () => {
  const { db, role } = await guestDatabase();
  const { host, member, other } = guestIds;
  const picks = async (
    viewer: string,
    friend?: string,
    idea?: string,
    want = true,
  ) =>
    (
      await db.query("select * from public.double_yes($1,$2,$3,$4)", [
        viewer,
        friend ?? null,
        idea ?? null,
        friend ? want : null,
      ])
    ).rows;
  try {
    await role("authenticated", host);
    await assert.rejects(db.query("select * from private.double_yes"));
    await assert.rejects(picks(member, host, "coffee"));
    await assert.rejects(picks(host, other, "coffee"));
    await assert.rejects(picks(host, member, "bad"));
    assert.deepEqual(await picks(host, member, "coffee"), [
      { friend_id: member, idea: "coffee", matched: false },
    ]);
    await role("authenticated", member);
    assert.deepEqual(await picks(member), []);
    assert.equal((await picks(member, host, "walk"))[0].matched, false);
    await picks(member, host, "coffee");
    await role("authenticated", host);
    assert.deepEqual(await picks(host, member, "coffee"), [
      { friend_id: member, idea: "coffee", matched: true },
    ]);
    await picks(host, member, "coffee", false);
    await role("authenticated", member);
    assert.ok((await picks(member)).every((row) => !row.matched));
    await role("root");
    await db.query(
      "insert into public.blocks(blocker_id,blocked_id) values ($1,$2)",
      [member, host],
    );
    assert.equal(
      (await db.query("select * from private.double_yes")).rows.length,
      0,
    );
    await role("authenticated", host);
    await assert.rejects(picks(host, member, "coffee"));
  } finally {
    await db.close();
  }
});
