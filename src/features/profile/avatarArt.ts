export const skin = ["#F1BD94", "#B97550", "#E3A776", "#875135", "#FFD8B3", "#CC916C"];
export const shirts = [
  "#8D75DF",
  "#48B7A6",
  "#EF9A68",
  "#E7789E",
  "#679ED5",
  "#A3BC58",
];
export function avatarSeed(id: string) {
  return [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 216;
}

export const hairstyles = [
  "Swept fringe", "Top knot", "Golden waves", "Coils", "Copper bob", "Silver and glasses",
] as const;
const hairColors = ["#362639", "#633828", "#DF9A3D", "#222038", "#AA452D", "#CECAD6"];
const hairlines = [
  "M21 44Q12 25 29 16L25 11Q37 14 53 8Q80 6 75 44L68 36L63 24Q48 37 27 34Z",
  "M21 43Q13 13 47 12Q79 11 75 43L68 35Q59 34 48 22Q41 33 28 35Z",
  "M21 43Q11 32 21 24Q21 9 37 12Q47 2 58 12Q74 7 76 24Q85 36 73 43L66 29Q46 42 33 27Z",
  "M21 44Q8 41 14 30Q5 19 21 16Q20 4 35 9Q45 -2 54 7Q68 2 71 15Q85 14 81 28Q90 38 74 44L66 30Q57 35 48 29Q40 36 28 31Z",
  "M20 48Q12 11 47 9Q82 9 76 48L69 33L50 33L47 25L44 33L28 33Z",
  "M22 42Q14 26 22 20Q24 6 42 11Q51 3 67 10L63 15Q81 18 75 43L65 28Q53 32 34 24Z",
];
export const avatarParts = { Tone: 1, Outfit: 6, Hair: 36 } as const;
export type AvatarPart = keyof typeof avatarParts;
export function avatarChoice(seed: number, part: AvatarPart) {
  return Math.floor(seed / avatarParts[part]) % 6;
}
export function changeAvatarPart(seed: number, part: AvatarPart, choice: number) {
  return seed + (choice - avatarChoice(seed, part)) * avatarParts[part];
}

// These same 216 portraits are used by native SVG, Leaflet and the editor.
const portraits: string[] = [];
export function miniAvatarSvg(seed: number) {
  const n = Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) % 216 : 0;
  if (portraits[n]) return portraits[n];
  const tone = skin[avatarChoice(n, "Tone")];
  const outfit = avatarChoice(n, "Outfit");
  const shirt = shirts[outfit];
  const style = avatarChoice(n, "Hair");
  const hair = hairColors[style];
  const necklines = [
    "M30 79L42 94M66 79L54 94", "M37 76Q48 90 59 76", "M25 84H71M31 90H65",
    "M30 80L44 85L48 78L52 85L66 80", "M47 80V95M29 80V90M67 80V90", "M34 76L48 88L62 76",
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
<circle cx="48" cy="48" r="48" fill="${shirt}" opacity=".26"/>
${style === 4 ? `<path d="M20 31Q22 55 13 62Q48 78 83 62Q74 51 76 31Z" fill="${hair}"/>` : ""}
<path d="M20 86Q22 70 48 70Q74 70 76 86A47 47 0 0 1 20 86" fill="${shirt}"/>
<path d="${necklines[outfit]}" stroke="#FFF" stroke-width="3" opacity=".7" fill="none"/>
<path d="M40 63V74Q48 82 56 74V63" fill="${tone}"/>
<path d="M40 64V72Q48 77 56 72V64" opacity=".16" fill="#531C30"/>
<path d="M24 39C14 37 13 53 25 52Q27 71 48 72Q69 71 71 52C83 53 82 37 72 39Q71 14 48 14Q25 14 24 39" fill="${tone}"/>
${style === 1 ? `<ellipse cx="48" cy="14" rx="14" ry="11" fill="${hair}"/>` : ""}
<path d="${hairlines[style]}" fill="${hair}"/>
<g fill="#251C30"><ellipse cx="37" cy="46" rx="3" ry="4"/><ellipse cx="59" cy="46" rx="3" ry="4"/></g>
<path d="M32 39Q37 36 41 38M55 38Q59 36 64 39M42 57Q48 63 54 57" fill="none" stroke="#392236" stroke-width="2.5" stroke-linecap="round"/>
<path d="M29 53h6M61 53h6" stroke="#E06059" stroke-width="4" opacity=".56" stroke-linecap="round"/>
${style === 5 ? '<g fill="none" stroke="#322E47" stroke-width="2.2"><circle cx="36" cy="46" r="9"/><circle cx="60" cy="46" r="9"/><path d="M45 45h6"/></g>' : ""}
</svg>`;
  portraits[n] = svg;
  return svg;
}
