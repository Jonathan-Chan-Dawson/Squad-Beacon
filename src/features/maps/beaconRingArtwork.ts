/** Shared SVG stroke in face coordinates. Petals use their final on-screen size. */
export function upcomingBeaconRing(size: number, radius: number, renderedSize = size) {
  const segments = renderedSize >= 36 ? 6 : renderedSize >= 24 ? 4 : 3;
  const strokeWidth = size >= 36 ? 3.2 : 2.6;
  const inset = strokeWidth / 2 + 0.3;
  const edge = size - inset;
  const center = size / 2;
  const corner = radius - inset;
  const start = radius;
  const end = size - radius;
  const perimeter = 4 * (size - 2 * radius) + 2 * Math.PI * corner;
  // Round caps consume one stroke width of each gap. Put the path seam in a gap.
  const gap = strokeWidth + (renderedSize >= 36 ? 2.8 : 2.1) * size / renderedSize;
  const arc = `A${corner} ${corner} 0 0 1`;
  const path = `M${center} ${inset}H${end}${arc} ${edge} ${start}V${end}${arc} ${end} ${edge}H${start}${arc} ${inset} ${end}V${start}${arc} ${start} ${inset}Z`;
  return {
    path,
    strokeWidth,
    dash: perimeter / segments - gap,
    gap,
    offset: -gap / 2,
  };
}

export function appendUpcomingBeaconRing(
  face: HTMLElement, size: number, radius: number, renderedSize: number, borderWidth: number, color: string,
) {
  const { path, strokeWidth, dash, gap, offset } = upcomingBeaconRing(size, radius, renderedSize);
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("data-testid", "map-upcoming-beacon-ring");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.style.cssText = `position:absolute;top:-${borderWidth}px;left:-${borderWidth}px;width:${size}px;height:${size}px;pointer-events:none;`;
  const stroke = document.createElementNS(ns, "path");
  stroke.setAttribute("d", path);
  stroke.setAttribute("fill", "none");
  stroke.setAttribute("stroke", color);
  stroke.setAttribute("stroke-width", String(strokeWidth));
  stroke.setAttribute("stroke-dasharray", `${dash} ${gap}`);
  stroke.setAttribute("stroke-dashoffset", String(offset));
  stroke.setAttribute("stroke-linecap", "round");
  svg.append(stroke);
  face.append(svg);
}
