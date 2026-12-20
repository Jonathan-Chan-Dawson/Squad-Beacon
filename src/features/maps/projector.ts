import type { beaconPinEmphasis } from "./markerIdentity";
import { tintMapColor } from "./markerIdentity";
import type { MapStarStops } from "./clusterBloom";

export const clusterPrism = { pearl: "#FFF7EB", neutral: "#FFF0D7", planning: "#E5B7D8" };

export function clusterProjectionAccent(beaconTones: readonly string[], planningCount: number) {
  if (planningCount && !beaconTones.length) return clusterPrism.planning;
  if (beaconTones.length && !planningCount && beaconTones.every((tone) => tone === beaconTones[0]))
    return tintMapColor(clusterPrism.neutral, beaconTones[0], 0.26);
  return planningCount ? "#F3DCE2" : clusterPrism.neutral;
}

let nextStarGradientId = 0;
export function appendStarGradient(svg: SVGSVGElement, stops: MapStarStops) {
  const ns = "http://www.w3.org/2000/svg";
  const id = `map-star-gradient-${++nextStarGradientId}`;
  const defs = document.createElementNS(ns, "defs");
  const gradient = document.createElementNS(ns, "linearGradient");
  gradient.id = id;
  gradient.setAttribute("x1", "18%");
  gradient.setAttribute("y1", "0%");
  gradient.setAttribute("x2", "85%");
  gradient.setAttribute("y2", "100%");
  for (const [offset, color] of stops) {
    const stop = document.createElementNS(ns, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    gradient.append(stop);
  }
  defs.append(gradient);
  svg.append(defs);
  return `url(#${id})`;
}

export function beaconProjectionDimensions(tier: "close" | "medium" | "far") {
  if (tier === "close") return { height: 19, width: 32, opacity: 0.66 };
  if (tier === "medium") return { height: 14, width: 26, opacity: 0.56 };
  return { height: 11, width: 22, opacity: 0.5 };
}

export function planningProjectionDimensions(face: number) {
  return { height: Math.round(face * 0.48), width: Math.round(face * 0.96), opacity: 0.62 };
}

export function appendMapGlyph(parent: HTMLElement, pathData: string, size: number, strokeWidth = 1.9) {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "display:block;flex:none;";
  const path = document.createElementNS(namespace, "path");
  path.setAttribute("d", pathData);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", String(strokeWidth));
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  parent.append(svg);
  return svg;
}

export function appendBeaconUpperBeam(
  parent: HTMLElement,
  lighting: NonNullable<ReturnType<typeof beaconPinEmphasis>>,
  top: number,
  center?: number,
) {
  const { color, core, beamHeight, beamWidth, coreWidth, beamOpacity } = lighting;
  const light = document.createElement("span");
  light.dataset.testid = "beacon-marker-beam";
  light.setAttribute("aria-hidden", "true");
  light.style.cssText = `position:absolute;top:${top - beamHeight + 2}px;left:${center === undefined ? "50%" : `${center}px`};width:${beamWidth}px;height:${beamHeight}px;transform:translateX(-50%);opacity:${beamOpacity};background:linear-gradient(to top,${core},${color} 34%,${color}90 58%,transparent 92%) center / ${coreWidth}px 100% no-repeat,radial-gradient(ellipse at bottom,${color}c0,${color}50 44%,transparent 80%);border-radius:50% 50% 4px 4px;pointer-events:none;`;
  parent.append(light);
}

export function appendMapProjector(
  parent: HTMLElement,
  color: string,
  top: number,
  height: number,
  width: number,
  opacity: number,
  kind: "beacon" | "person" | "cluster" | "planning",
  center?: number,
  baseRadius = 5,
) {
  const projector = document.createElement("span");
  projector.dataset.testid = `map-${kind}-projector`;
  projector.setAttribute("aria-hidden", "true");
  projector.style.cssText = `position:absolute;left:${center === undefined ? "50%" : `${center}px`};top:${top}px;width:${width}px;height:${height}px;transform:translateX(-50%);pointer-events:none;opacity:${opacity};color:${color};`;
  const beam = document.createElement("span");
  beam.style.cssText =
    "position:absolute;inset:0;background:linear-gradient(transparent, currentColor 52%, currentColor);clip-path:polygon(15% 0,85% 0,56% 100%,44% 100%);";
  if (kind === "cluster") {
    beam.style.background = `linear-gradient(170deg, ${color}25, ${color} 30%, ${clusterPrism.pearl} 60%, ${color})`;
  }
  const core = document.createElement("span");
  core.style.cssText =
    "position:absolute;inset:0;background:linear-gradient(transparent 12%, #ffffff50 72%, #ffffffb3);clip-path:polygon(37% 0,63% 0,52% 100%,48% 100%);";
  const base = document.createElement("span");
  base.dataset.projectorPart = "base";
  base.style.cssText =
    "position:absolute;inset:auto 0 -5px;height:10px;border-radius:50%;background:radial-gradient(ellipse,#ffffffb3 8%,currentColor 22%,transparent 48%,currentColor 61%,transparent 72%);";
  if (kind === "cluster") {
    base.style.background = `radial-gradient(ellipse, ${clusterPrism.pearl} 10%, ${color}a0 29%, transparent 49%, ${color}b0 60%, transparent 76%)`;
  }
  base.style.bottom = `-${baseRadius}px`;
  base.style.height = `${baseRadius * 2}px`;
  projector.append(beam, core, base);
  parent.append(projector);
}
