// Regenerate Expo launcher layers and the in-app mark from the same geometry.
const { Resvg } = require("@resvg/resvg-js");
const { PNG } = require("pngjs");
const { writeFileSync } = require("node:fs");
const path = require("node:path");
const defs = `<defs>
<linearGradient id="sky" x2=".95" y2="1"><stop stop-color="#3158BB"/><stop offset=".52" stop-color="#1B2E76"/><stop offset="1" stop-color="#101743"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#4BCBE3" stop-opacity=".54"/><stop offset="1" stop-color="#4476FF" stop-opacity="0"/></radialGradient>
<linearGradient id="ice" x2=".3" y2="1"><stop stop-color="white"/><stop offset=".45" stop-color="#EFFDFF"/><stop offset="1" stop-color="#80F0DD"/></linearGradient>
<linearGradient id="sun" x2=".2" y2="1"><stop stop-color="#FFF09A"/><stop offset="1" stop-color="#FFB542"/></linearGradient>
</defs>`;
const background = `<rect width="108" height="108" fill="url(#sky)"/><circle cx="54" cy="44" r="56" fill="url(#glow)"/>`;
function mark(mono) {
  const paint = (color) => (mono ? "#000" : color);
  return `<g fill="none" stroke-linecap="round">
 <ellipse cx="54" cy="79" rx="18" ry="5.4" stroke="${paint("#67E9E2")}" opacity="${mono ? 1 : 0.82}" stroke-width="3.5"/>
 <path d="M26 24Q6 45 26 66M82 24Q102 45 82 66" stroke="${paint("#82F5DE")}" stroke-width="6.5"/>
 <path d="M34 33Q24 45 34 57M74 33Q84 45 74 57" stroke="${paint("#E1FFFA")}" stroke-width="5.4"/>
 <path fill="${paint("url(#ice)")}" fill-rule="evenodd" d="M54 74C51 74 36 54 36 44A18 18 0 1 1 72 44C72 54 57 74 54 74ZM54 33A11 11 0 1 0 54 55A11 11 0 1 0 54 33Z"/>
 <circle cx="54" cy="44" r="6.5" fill="${paint("url(#sun)")}"/>
 </g>`;
}
function render(name, width, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="${width}" height="${width}">${defs}${body}</svg>`;
  const raster = new Resvg(svg).render();
  writeFileSync(
    path.join(__dirname, "../assets/images", name + ".png"),
    name === "icon"
      ? PNG.sync.write({ width, height: width, data: raster.pixels }, { colorType: 2 })
      : raster.asPng(),
  );
}
const safe = (mono) =>
  `<g transform="translate(15.12 15.12) scale(.72)">${mark(mono)}</g>`;
render("icon", 1024, background + mark(false));
render("android-icon-background", 1024, background);
render("android-icon-foreground", 1024, safe(false));
render("android-icon-monochrome", 1024, safe(true));
render("splash-icon", 512, mark(false));
render("favicon", 64, background + mark(false));
render("beacon-mark", 192, background + mark(false));
