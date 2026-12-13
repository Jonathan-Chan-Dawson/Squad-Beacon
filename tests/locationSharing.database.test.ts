import test from "node:test";
import assert from "node:assert/strict";
import { guestDatabase, guestIds } from "./guestDatabase";

test("foreground consent, reader isolation, direct replay, activity revocation and expiry",async()=>{
 const {db,role,beacon}=await guestDatabase();
 const {host,member}=guestIds;
 let viewer=host;
 async function login(id:string){viewer=id;await role("authenticated",id)}
 async function act(action:string,payload:object,key=crypto.randomUUID()){
 return (await db.query<{r:{id:string}}>("select public.beacon_action($1,$2,$3) r",[action,JSON.stringify({expected_actor_id:viewer,...payload}),key])).rows[0].r;
 }
 const rows=async()=> (await db.query("select * from public.locations")).rows;
 const grants=async()=> (await db.query<{r:{location_grants:{id:string}[],locations:{expires_at:string}[]}}>("select private.location_projection() r")).rows[0].r;
 try {
 const aid=await beacon();
 await role("root");
 await db.query("update public.activities set starts_at=now() where id=$1",[aid]);
 await db.query("insert into public.rsvps(activity_id,user_id,status,approved) values($1,$2,'going',true) on conflict(activity_id,user_id) do update set status='going',approved=true",[aid,member]);
 await login(host);
 assert.equal((await rows()).length,0);
 await assert.rejects(act("location_share",{kind:"selected",recipients:[guestIds.other]}));
 await assert.rejects(act("location_share",{kind:"friends",expected_actor_id:member}));
 const regular=await act("location_share",{kind:"selected",recipients:[member]});
 const id=(await rows())[0].id;
 const point={id,latitude:32.60789,longitude:-85.48328,captured_at:new Date().toISOString()};
 await assert.rejects(act("location_publish",{...point,latitude:91}));
 await assert.rejects(act("location_publish",{...point,captured_at:"2000-01-01"}));
 await act("location_publish",point);
 await assert.rejects(act("update_location",point));
 await login(member);
 assert.equal((await rows())[0].latitude,32.61);
 assert.equal((await rows())[0].longitude,-85.48);
 await login(guestIds.other);assert.equal((await rows()).length,0);
 await login(host);
 const key=crypto.randomUUID(),direct={kind:"direct",recipients:[member]};
 const grant=await act("location_share",direct,key);
 assert.deepEqual(await act("location_share",direct,key),grant);
 assert.equal((await db.query("select body from public.messages where location_ref=$1",[grant.id])).rows.length,1);
 await act("location_stop",regular);
 await login(member);
 const view=await grants();
 assert.equal(view.location_grants.length,1);
 assert.ok(Date.parse(view.locations[0].expires_at)<=Date.now()+3601000);
 await login(host);
 await act("location_share",{kind:"activity",activity_id:aid,recipients:[member]});
 await act("location_stop",grant);
 await login(member);assert.equal((await rows()).length,1);
 await role("root");
 await db.query("delete from public.rsvps where activity_id=$1 and user_id=$2",[aid,member]);
 await login(member);assert.equal((await rows()).length,0);
 await login(host);await act("location_share",direct);
 await role("root");await db.exec("update private.location_grants set expires_at=now()-interval '1 minute'");
 await login(member);assert.equal((await rows()).length,0);
 await login(host);await act("location_share",{kind:"friends"});
 await role("root");await db.exec("update public.locations set updated_at=now()-interval '8 hours'");
 await login(member);assert.equal((await rows()).length,0);
 await role("root");await db.exec("update public.locations set updated_at=now()");
 await db.query("insert into public.blocks values($1,$2)",[member,host]);
 await login(member);assert.equal((await rows()).length,0);
 await login(host);await act("location_stop",{scope:"all"});assert.equal((await rows()).length,0);
 } finally {await db.close()}
});
