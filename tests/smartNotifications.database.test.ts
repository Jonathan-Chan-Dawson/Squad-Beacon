import assert from "node:assert/strict";
import test from "node:test";
import { guestDatabase, guestIds as ids } from "./guestDatabase";

test("notification preferences, message targeting and grouped push use the existing authorized queue", async () => {
  const { db, role, beacon } = await guestDatabase();
  const command = async (viewer: string, name: string, payload: Record<string, unknown>) => {
    await role("authenticated", viewer);
    return db.query("select public.beacon_action($1,$2::jsonb,gen_random_uuid())", [name, JSON.stringify(payload)]);
  };
  const send = (body: string, reply?: string) => command(ids.host, "send_message", { recipient_id: ids.member, body, reply_to_id: reply });
  const preference = (input: Record<string, unknown>) => command(ids.member, "set_notification_preference", { scope: "dm", target_id: ids.host, ...input });
  const events = async (kind: string) => {
    await role("root");
    return (await db.query<{ delivery_group: string; id: string; body: string }>("select id, body, delivery_group from public.notices where delivery_kind=$1 order by created_at", [kind])).rows;
  };
  const claim = async () => {
    await role("root");
    await db.exec("update private.push_queue set available_at=now()-interval '1 second'");
    await role("service_role");
    return (await db.query<{ jobs: { kind: string; body: string; target_id: string; collapse_key: string }[] }>("select public.beacon_claim_push() jobs")).rows[0].jobs;
  };
  try {
    await role("root");
    await db.query("insert into public.push_tokens(user_id,token) values($1,'test-device')", [ids.member]);
    await db.query("update public.profiles set quiet_start=0,quiet_end=0 where id=$1", [ids.member]);
    await db.exec("update private.notification_delivery_configuration set enabled=true");
    await send("An ordinary message");
    await send("not a mention: sample@member.com, @membership");
    assert.equal((await events("dm")).length, 0);
    await command(ids.member, "send_message", { recipient_id: ids.host, body: "Question" });
    await role("root");
    const reference = (await db.query<{ id: string }>("select id from public.messages where author_id=$1", [ids.member])).rows[0].id;
    await send("@Member, my reply", reference);
    await send("A reply also targets a person without a mention.", reference);
    await assert.rejects(send("Wrong reference", crypto.randomUUID()), /no longer available/);
    const messages = await events("dm");
    assert.equal(messages.length, 2);
    assert.equal(messages[0].delivery_group, messages[1].delivery_group);
    const first = await claim();
    assert.equal(first.length, 1);
    assert.equal(first[0].body, "2 new chat messages");
    assert.equal(first[0].kind, "dm");
    assert.equal(first[0].target_id, ids.host);
    assert.ok(first[0].collapse_key);
    assert.deepEqual(await claim(), []);
    await preference({ mode: "all" });
    await preference({ duration: 1 });
    await send("Muted @member");
    assert.equal((await events("dm")).length, 2);
    await role("root");
    await db.exec("update private.notification_preferences set mute_until=now()-interval '1 second'; update public.notices set created_at=now()-interval '1 minute' where delivery_kind='dm'");
    await send("All messages restored after mute");
    await role("authenticated", ids.member);
    const snapshot = (await db.query<{ result: { notification_preferences: { mode: string }[] } }>("select public.beacon_snapshot() result")).rows[0].result;
    assert.equal(snapshot.notification_preferences[0].mode, "all");
    assert.equal((await db.query("select id from public.notices where delivery_kind='dm'")).rows.length, 0);
    const focusId = crypto.randomUUID();
    await db.query("select public.beacon_chat_presence($1,'dm',$2,$3,true)", [ids.member, ids.host, focusId]);
    assert.deepEqual(await claim(), []);
    await role("authenticated", ids.host);
    await assert.rejects(db.query("select public.beacon_chat_presence($1,'dm',$2,$3,true)", [ids.member, ids.host, focusId]), /account changed/);

    const ping = async (title: string) => {
      const starts = new Date(Date.now() + 4 * 3600000).toISOString();
      const ends = new Date(Date.now() + 5 * 3600000).toISOString();
      const deadline = new Date(Date.now() + 3600000).toISOString();
      const { rows } = await command(ids.host, "create_planning_thread", {
        kind: "ping", title, deadline_at: deadline, audience: "friends",
        payload: { title, category: "Study", mode: "squad", audience: "friends", starts_at: starts, ends_at: ends, timezone: "UTC", label: "Library", latitude: 40, longitude: -90 },
      });
      return (rows[0] as { beacon_action: { id: string } }).beacon_action.id;
    };
    const answered = await ping("Answered");
    const stillOpen = await ping("Needs attention");
    await command(ids.member, "respond_planning_ping", { thread_id: answered, response: "pass" });
    const planning = await claim();
    assert.equal(planning.length, 1);
    assert.equal(planning[0].target_id, stillOpen);
    assert.equal(planning[0].kind, "planning");

    const activity = await beacon();
    await role("root");
    await db.query("insert into public.rsvps(activity_id,user_id,status,approved) values($1,$2,'going',true)", [activity, ids.member]);
    await db.query("update public.activities set starts_at=starts_at+interval '5 minutes' where id=$1", [activity]);
    assert.equal((await events("beacon_change")).length, 0);
    await db.query("update public.activities set starts_at=starts_at+interval '20 minutes' where id=$1", [activity]);
    const changes = await claim();
    assert.equal(changes.length, 1);
    assert.match(changes[0].body, /changed time/);
    await role("root");
    await db.query("update public.activities set status='cancelled' where id=$1", [activity]);
    const cancelled = await claim();
    assert.equal(cancelled.length, 1);
    assert.match(cancelled[0].body, /cancelled/);

    await role("root");
    const squad = crypto.randomUUID();
    await db.query("insert into public.squads(id,owner_id,name) values($1,$2,'Planning squad')", [squad, ids.host]);
    await db.query("insert into public.squad_members(squad_id,user_id,role) values($1,$2,'owner'),($1,$3,'member') on conflict do nothing", [squad, ids.host, ids.member]);
    await command(ids.member, "set_notification_preference", { scope: "squad_planning", target_id: squad, duration: "forever" });
    await command(ids.host, "send_group_message", { scope: "squad", squad_id: squad, body: "@member, good to see you." });
    const group = await claim();
    assert.deepEqual(group.map(({ kind, target_id }) => [kind, target_id]), [["squad_chat", squad]]);

    await role("root");
    await db.exec("update public.notices set created_at=now()-interval '1 minute' where delivery_kind='squad_chat'");
    await command(ids.host, "send_group_message", { scope: "squad", squad_id: squad, body: "@member, you have another message." });
    await role("root");
    await db.query("delete from public.squad_members where squad_id=$1 and user_id=$2", [squad, ids.member]);
    assert.deepEqual(await claim(), []);

    await role("authenticated", ids.host);
    const otherSnapshot = (await db.query<{ result: { notification_preferences: unknown[] } }>("select public.beacon_snapshot() result")).rows[0].result;
    assert.deepEqual(otherSnapshot.notification_preferences, []);

  } finally {
    await db.close();
  }
});
