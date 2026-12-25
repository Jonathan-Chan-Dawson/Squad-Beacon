import test from "node:test";
import assert from "node:assert/strict";
import { guestDatabase, guestIds } from "./guestDatabase";

test("only service cleanup can list an uploader's memory files", async () => {
  const { db, role } = await guestDatabase();
  try {
    await role("root", guestIds.host);
    const path = "event/" + guestIds.host + "/photo.jpg";
    await db.query(`insert into storage.objects(bucket_id,name) values
      ('beacon-memories',$1),('beacon-memories',$2),('avatars',$1)`,
      [path, "event/" + guestIds.member + "/video.mp4"]);
    const query = "select * from public.account_memory_paths($1)";
    assert.deepEqual((await db.query(query,[guestIds.host])).rows, [{ path }]);
    assert.deepEqual((await db.query("select has_function_privilege('service_role','public.account_memory_paths(uuid)','execute') as allowed")).rows,[{allowed:true}]);
    await role("authenticated", guestIds.host);
    await assert.rejects(db.query(query,[guestIds.host]), /permission denied/);
  } finally { await db.close(); }
});
