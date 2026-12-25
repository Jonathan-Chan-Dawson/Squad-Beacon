import { admin, headers, user } from "../_shared/server.ts";
Deno.serve(async (request) => {
  let cors: Record<string, string>;
  try {
    cors = headers(request, "https://squad-beacon.vercel.app");
  } catch {
    return new Response("Forbidden", { status: 403 });
  }
  if (request.method === "OPTIONS")
    return new Response(null, { headers: cors });
  if (request.method !== "POST")
    return new Response("Method not allowed", { status: 405, headers: cors });
  try {
    const account = await user(request),
      db = admin();
    // Delete storage before auth deletion; failures leave the account intact and retryable.
    for (let i = 0; i < 100; i++) {
      const { data, error } = await db.storage
        .from("avatars")
        .list(account.id, { limit: 100, offset: 0 });
      if (error) throw error;
      if (!data?.length) break;
      const removed = await db.storage
        .from("avatars")
        .remove(data.map((f) => account.id + "/" + f.name));
      if (removed.error) throw removed.error;
      if (i === 99)
        throw new Error("Storage cleanup incomplete; retry deletion.");
    }
    // Memory paths use activity ID first, uploader ID second. Include uploads
    // that never made it into the memories table after a failed save.
    for (let batch = 0; batch < 100; batch++) {
      const { data, error } = await db.rpc("account_memory_paths", { p_account: account.id });
      if (error || !Array.isArray(data)) throw new Error("Memory lookup failed.");
      if (data.length === 0) break;
      const paths = data.map(({ path }: { path: string }) => path);
      if (paths.some((path) => path.split("/")[1] !== account.id)) throw new Error("Invalid memory path.");
      const removed = await db.storage.from("beacon-memories").remove(paths);
      if (removed.error || batch === 99) throw new Error("Memory cleanup incomplete. Retry deletion.");
    }
    const { error } = await db.auth.admin.deleteUser(account.id);
    if (error) throw error;
    return new Response(JSON.stringify({ deleted: true }), { headers: cors });
  } catch {
    return new Response(
      JSON.stringify({ error: "Deletion failed. Please sign in again or contact support." }),
      { status: 400, headers: cors },
    );
  }
});
