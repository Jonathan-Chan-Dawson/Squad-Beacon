import test from "node:test";
import assert from "node:assert/strict";
import {
  friendInviteUrl,
  friendInviteMessage,
} from "@/src/features/people/friendInvite";

test("friend invites use the configured HTTPS website and include a manual username", () => {
  assert.equal(
    friendInviteUrl("maya_coffee", "https://beacon.example/"),
    "https://beacon.example/invite?username=maya_coffee",
  );
  assert.match(friendInviteMessage("maya_coffee"), /@maya_coffee/);
});
test("missing and invalid websites fall back to the installed app", () => {
  for (const origin of [
    "",
    "http://beacon.example",
    "https://beacon.example/x",
  ]) {
    assert.equal(
      friendInviteUrl("maya", origin),
      "squadbeacon://invite?username=maya",
    );
  }
});
