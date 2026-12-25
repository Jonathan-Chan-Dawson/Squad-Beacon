import test from "node:test";
import assert from "node:assert/strict";
import { cityIdeas, ideas } from "../src/features/maps/ideaCatalog";
import { beaconTemplateCatalog, templates } from "../src/shared/templates";

const lakes = {
  zoom: 6, center: { latitude: 42, longitude: -87 },
  bounds: { west: -99, east: -75, north: 51, south: 33 },
};

test("Great Lakes suggestions are stable city ideas with real recipes", () => {
  const pins = cityIdeas(lakes, 970, 890, 20000);
  assert.ok(pins.length >= 5 && pins.length <= 14);
  assert.ok(pins.some(p => p.ideaCity === "Chicago"));
  assert.deepEqual(pins, cityIdeas(lakes, 970, 890, 20000));
  assert.deepEqual(cityIdeas({ ...lakes, zoom: 15 }, 970, 890, 20000), []);
  for (const pin of pins) {
    assert.ok(pin.suggestion && !pin.activityId && !pin.threadId);
    assert.equal(pin.title, ideas.find(i => i.recipe === pin.ideaRecipe)?.title);
  }
  assert.ok(ideas.length >= 180);
  for (const idea of ideas)
    assert.equal(beaconTemplateCatalog[Number(idea.recipe) - templates.length].title, idea.title);
});

test("wrapped viewports exclude cities outside the visible region", () => {
  const pins = cityIdeas({ ...lakes, bounds: { west: 145, east: -145, north: 45, south: -60 } }, 900, 950, 20200);
  assert.ok(pins.length);
  assert.ok(pins.every(p => p.longitude >= 145 || p.longitude <= -145));
});
