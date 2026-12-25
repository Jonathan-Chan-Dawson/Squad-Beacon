import test from "node:test";
import assert from "node:assert/strict";
import { generateIdeas, restoreIdeas, cityIdeas, ideas, ideaFocusZoom, nextIdea } from "../src/features/maps/ideaCatalog";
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
  assert.deepEqual(cityIdeas({ ...lakes, zoom: 17 }, 970, 890, 20000), []);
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

test("live markers take priority while other cities still have ideas", () => {
  const chicago = cityIdeas(lakes,970,890,20000).find(p => p.ideaCity === "Chicago")!;
  const rest = cityIdeas(lakes,970,890,20000,[chicago]);
  assert.ok(rest.length > 0 && rest.length <= 5);
  assert.ok(!rest.some(p => p.id === chicago.id));
});

test("one close-up idea stays separate from the draft and zoom never backs out", () => {
  const center = {latitude:41.885,longitude:-87.642};
  const view = {zoom:13,center,bounds:{west:-87.67,east:-87.61,north:41.925,south:41.845}};
  const batch = generateIdeas(view,320,568,20000,[]);
  const pins = restoreIdeas(batch.refs);
  assert.equal(pins[0]?.ideaCity, "Chicago");
  assert.deepEqual(restoreIdeas(JSON.parse(JSON.stringify(batch.refs))), pins);
  assert.equal(pins.length,1);
  const point = pins[0];
  const next = nextIdea(point);
  assert.notEqual(point.ideaRecipe,next.ideaRecipe);
  assert.equal(point.latitude,next.latitude);
  assert.deepEqual([4,9,13,16,19].map(ideaFocusZoom),[11,11,15,17,19]);
});

test("empty water and unrecognized catalog references never produce grid pins", () => {
  const view = {zoom:14,center:{latitude:42.5,longitude:-87},bounds:{west:-87.02,east:-86.98,north:42.51,south:42.49}};
  assert.deepEqual(generateIdeas(view,390,844,100,[]).refs, []);
  assert.deepEqual(restoreIdeas([{city:999999, recipe:"0"}]), []);
});
