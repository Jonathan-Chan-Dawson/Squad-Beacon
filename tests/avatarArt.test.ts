import assert from "node:assert/strict";
import test from "node:test";
import { avatarChoice, changeAvatarPart, miniAvatarSvg, type AvatarPart } from "../src/features/profile/avatarArt";

test("every saved avatar has distinct artwork and each control changes only its own part", () => {
  const portraits = new Set<string>();
  const parts: AvatarPart[] = ["Hair", "Tone", "Outfit"];
  for (let seed = 0; seed < 216; seed++) {
    portraits.add(miniAvatarSvg(seed));
    for (const part of parts) {
      for (let option = 0; option < 6; option++) {
        const next = changeAvatarPart(seed, part, option);
        assert.ok(next >= 0 && next < 216);
        for (const key of parts) {
          assert.equal(avatarChoice(next, key), key === part ? option : avatarChoice(seed, key));
        }
      }
    }
  }
  assert.equal(portraits.size, 216);
  assert.equal(miniAvatarSvg(NaN), miniAvatarSvg(0));
});
