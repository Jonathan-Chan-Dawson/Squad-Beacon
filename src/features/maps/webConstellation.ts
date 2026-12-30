import { appendBeaconUpperBeam, appendMapProjector, appendStarGradient, clusterProjectionAccent } from "./projector";
import {
  beaconPinEmphasis,
  beaconMarkerColor,
  mapIdentityColors,
  tintMapColor,
  planningMarkerArtwork,
  distantBeaconPinEmphasis,
  type BeaconMarkerState,
} from "./markerIdentity";
import {
  clusterCountParts,
  clusterCountPaint,
  clusterCountAccessibilityLabel,
  CLUSTER_COUNT_PATHS,
  CLUSTER_FRIEND_SHADOW_OPACITY,
  CLUSTER_SHADOW_OPACITY,
} from "./clusterLayout";
import {
  bloomGeometry,
  denseBeaconCount,
  bloomAccessibilityLabel,
  petalBookmarkVisible,
  STELLAR_OUTLINE, STELLAR_PEOPLE, STELLAR_OPACITY, STELLAR_PERSON, clusterStarPaint, miniStarStops,
} from "./clusterBloom";
import type { ClusterPoint } from "./cluster";
import {
  presentationOpensExplorer,
  type NativeMapPresentation,
} from "./nativeMapPresentation";

type Options = {
  member: (point: ClusterPoint, faceSize: number) => HTMLButtonElement;
  open: (section?: "Beacons" | "Friends") => void;
  ink: string;
  friendColor?: (point: ClusterPoint) => string;
  friendAvatar?: (point: ClusterPoint) => string | undefined;
  friendOpacity?: (point: ClusterPoint) => number;
  surface: string;
  line: string;
  categoryColor: (category: NonNullable<ClusterPoint["category"]>) => string;
  beaconState?: (point: ClusterPoint) => BeaconMarkerState | undefined;
};
/** The foreground, density marks, and count positions use the same geometry as native. */
export function webConstellation(
  presentation: NativeMapPresentation,
  options: Options,
) {
  const { group, mode } = presentation;
  const geometry = bloomGeometry(presentation),
    { size, center, markerSize } = geometry;
  const explorer = !!presentationOpensExplorer(presentation);
  const node = document.createElement("div");
  node.dataset.testid = "map-constellation";
  node.dataset.mode = mode;
  node.dataset.zoomTier = presentation.scale;
  node.dataset.memberCount = String(group.members.length);
  node.dataset.beaconCount = String(presentation.beacons.length);
  node.dataset.planningCount = String(presentation.planning.length);
  node.dataset.friendCount = String(presentation.people.length);
  node.style.cssText = `position:relative;width:${size}px;height:${size}px;pointer-events:none;`;
  node.setAttribute("aria-label", bloomAccessibilityLabel(presentation));
  node.setAttribute("role", explorer ? "button" : "group");
  if (explorer) node.tabIndex = 0;
  const total = explorer && denseBeaconCount(presentation, !!geometry.countBadge);
  if (total) {
    const count = document.createElement("span");
    count.dataset.testid = "map-cluster-count";
    count.dataset.countKind = "beacon";
    count.dataset.countValue = String(total);
    count.textContent = String(total);
    const ring = presentation.owned.length ? mapIdentityColors.ownership : mapIdentityColors.selection;
    count.style.cssText = `position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;place-items:center;box-sizing:border-box;width:44px;height:44px;background:${clusterCountPaint.surface};color:${clusterCountPaint.ink};border-radius:50%;border:2px solid ${ring};box-shadow:0 0 0 5px ${ring}30,0 2px 8px #090e2860;font:700 ${total > 999 ? 12 : 16}px system-ui;pointer-events:auto;cursor:pointer;`;
    node.append(count);
    node.onclick = (event) => {
      event.stopPropagation();
      options.open();
    };
    node.onkeydown = (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      options.open();
    };
    return { node, size };
  }
  const hit = document.createElement("span");
  hit.setAttribute("aria-hidden", "true");
  hit.style.cssText =
    "position:absolute;inset:0;border-radius:50%;pointer-events:auto;cursor:pointer;";
  node.append(hit);
  if (geometry.shadowSize) {
    const shadow = document.createElement("span");
    shadow.dataset.testid = "cluster-circle-shadow";
    shadow.setAttribute("aria-hidden", "true");
    const opacity = geometry.friendsOnly
      ? CLUSTER_FRIEND_SHADOW_OPACITY
      : CLUSTER_SHADOW_OPACITY;
    shadow.style.cssText = `position:absolute;left:${geometry.shadowLeft}px;top:${geometry.shadowTop}px;width:${geometry.shadowSize}px;height:${geometry.shadowSize}px;border-radius:50%;background:radial-gradient(circle,rgba(0,0,0,${opacity}),transparent 72%);pointer-events:none;`;
    node.append(shadow);
  }
  const projector = geometry.projector;
  if (projector) {
    const primary = geometry.primary[0];
    appendMapProjector(
      node,
      explorer
        ? clusterProjectionAccent(presentation.beacons.map((point) => beaconMarkerColor(options.beaconState?.(point))), presentation.planning.length)
        : primary.kind === "planning" ? planningMarkerArtwork[primary.planningKind ?? "ping"].color
        : beaconMarkerColor(options.beaconState?.(primary)),
      center + projector.top,
      projector.height,
      projector.width,
      projector.opacity,
      explorer ? "cluster" : "beacon",
      center + projector.x,
      projector.baseRadius,
    );
  }
  if (geometry.signal) {
    const { x, y, width, glow } = geometry.signal;
    const signal = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    signal.setAttribute("data-testid", "cluster-signal");
    signal.setAttribute("data-signal-kind", geometry.friendsOnly ? "people" : "stellar");
    signal.setAttribute("aria-hidden", "true");
    signal.setAttribute("viewBox", "0 0 100 100");
    signal.style.cssText = `position:absolute;left:${center + x - width / 2}px;top:${center + y - width / 2}px;width:${width}px;height:${width}px;pointer-events:none;`;
    const path = (d: string, color: string, stroke?: string, strokeWidth?: number) => {
      const part = document.createElementNS("http://www.w3.org/2000/svg", "path");
      part.setAttribute("d", d);
      part.setAttribute("fill", color);
      if (stroke && strokeWidth) {
        part.setAttribute("stroke", stroke);
        part.setAttribute("stroke-width", String(strokeWidth));
        part.setAttribute("stroke-linejoin", "round");
      }
      signal.append(part);
      return part;
    };
    // The outer ring separates a regional group from a single point.
    path("M50 2a48 48 0 1 1 0 96a48 48 0 1 1 0-96", clusterCountPaint.surface,
      clusterCountPaint.line, 4);
    if (geometry.friendsOnly) {
      path(STELLAR_PEOPLE, "#B5CCEC", "#293750", 8);
    } else {
      const paint = clusterStarPaint(presentation.beacons.length, presentation.planning.length, presentation.people.length);
      if (glow) path(STELLAR_OUTLINE, "none", paint.glow, width >= 36 ? 8 : 5).setAttribute("opacity", "0.42");
      path(STELLAR_OUTLINE, appendStarGradient(signal, paint.stops), paint.stroke, 3);
    }
    node.append(signal);
  }
  const appendFriendAvatar = (marker: HTMLElement, point: ClusterPoint) => {
    const source = options.friendAvatar?.(point);
    if (!source) return;
    const avatar = document.createElement("img");
    avatar.src = source;
    avatar.alt = "";
    avatar.style.cssText =
      "width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;";
    marker.append(avatar);
  };
  const items: HTMLElement[] = [];
  geometry.primary.forEach((point, index) => {
    const accent =
      !explorer && point.kind === "beacon" && presentation.scale !== "close"
        ? distantBeaconPinEmphasis(
            beaconPinEmphasis(
              options.beaconState?.(point),
              false,
              options.categoryColor(point.category ?? "Other"),
            ),
            presentation.scale,
          )
        : null;
    if (accent?.beamHeight)
      appendBeaconUpperBeam(node, accent, center - markerSize / 2, center);
    const artwork = options.member(point, markerSize);
    let item: HTMLElement = artwork;
    if (explorer) {
      item = document.createElement("span");
      item.style.cssText = artwork.style.cssText;
      item.append(...Array.from(artwork.childNodes));
      item.setAttribute("aria-hidden", "true");
    }
    item.dataset.memberId = point.id;
    item.classList.add("map-petal-item");
    const offset = geometry.offsets[index] ?? { x: 0, y: 0 };
    Object.assign(item.style, {
      position: "absolute",
      left: `${center - 16 + offset.x}px`,
      top: `${center - 16 + offset.y}px`,
      width: "32px",
      height: "32px",
      zIndex: String(20 - index),
      pointerEvents: explorer ? "none" : "auto",
      transform: `scale(${markerSize / 32})`,
      transformOrigin: "50% 50%",
    });
    if (!explorer) {
      item.style.width = "44px";
      item.style.height = "44px";
      item.style.inset = `${center - 22}px auto auto ${center - 22}px`;
      item.style.transform = "none";
      item.style.justifyContent = "center";
      if (geometry.distant) {
        const person = point.kind === "person";
        const color = person
          ? (options.friendColor?.(point) ?? options.ink)
          : point.kind === "planning" ? planningMarkerArtwork[point.planningKind ?? "ping"].color
          : beaconMarkerColor(options.beaconState?.(point));
        const glyph = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        glyph.setAttribute("data-testid", person ? "map-single-person-signal" : "map-single-stellar-beacon");
        glyph.setAttribute("aria-hidden", "true");
        glyph.setAttribute("viewBox", "0 0 100 100");
        glyph.style.cssText = `width:${markerSize}px;height:${markerSize}px;opacity:${STELLAR_OPACITY};pointer-events:none;`;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", person ? STELLAR_PERSON : STELLAR_OUTLINE);
        path.setAttribute("fill", person ? color : appendStarGradient(glyph, miniStarStops(color)));
        glyph.append(path);
        item.replaceChildren(glyph);
      } else {
        const face = item.firstElementChild as HTMLElement | null;
        if (face) face.style.transform = `scale(${markerSize / 32})`;
      }
    }
    // Identity decorations never enlarge or obscure the established cluster footprint.
    const badges = item.querySelector('[data-testid="beacon-marker-badges"]');
    if (markerSize < 24 || (badges?.querySelector('[data-testid="beacon-saved-bookmark"]') && !petalBookmarkVisible(geometry, index)))
      badges?.remove();
    items.push(item);
    node.append(item);
  });
  geometry.satellites.forEach((point, index) => {
    const dot = document.createElement("span"),
      offset = geometry.satelliteOffsets[index],
      s = geometry.satelliteSize;
    dot.dataset.testid = "cluster-friend-satellite";
    dot.dataset.memberId = point.id;
    dot.setAttribute("aria-hidden", "true");
    const rim = tintMapColor(options.line, options.friendColor?.(point) ?? mapIdentityColors.friend, 0.55);
    const opacity = (presentation.friendsProminent ? 0.96 : 0.86) * (options.friendOpacity?.(point) ?? 1);
    dot.style.cssText = `position:absolute;left:${center + offset.x - s / 2}px;top:${center + offset.y - s / 2}px;width:${s}px;height:${s}px;box-sizing:border-box;border-radius:50%;background:${options.surface};color:${options.ink};border:1px solid ${rim};padding:1px;display:flex;align-items:center;justify-content:center;line-height:0;z-index:30;pointer-events:none;opacity:${opacity};`;
    appendFriendAvatar(dot, point);
    node.append(dot);
  });
  const renderCount = (
    button: HTMLButtonElement,
    parts: ReturnType<typeof clusterCountParts>,
    fontSize: number,
    height: number,
  ) => {
    button.querySelector("[data-count-content]")?.remove();

    const content = document.createElement("span");
    content.dataset.countContent = "true";
    content.setAttribute("aria-hidden", "true");
    content.style.cssText =
      "display:inline-flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;pointer-events:none;font-variant-numeric:tabular-nums;border-radius:12px;";
    content.style.height = height + "px";
    content.style.backgroundColor = clusterCountPaint.surface;
    content.style.border = "1px solid " + clusterCountPaint.line;
    parts.forEach((part, index) => {
      if (index) {
        const separator = document.createElement("span");
        separator.textContent = " · ";
        separator.style.cssText = "white-space:pre;width:8px;text-align:center;";
        content.append(separator);
      }
      const segment = document.createElement("span");
      segment.dataset.countKind = part.kind;
      segment.dataset.countValue = String(part.count);
      segment.style.cssText = "display:inline-flex;align-items:center;gap:3px;";
      const icon = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg",
      );
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("width", String(fontSize));
      icon.setAttribute("height", String(fontSize));
      icon.setAttribute("fill", "none");
      icon.setAttribute("stroke", clusterCountPaint.icons[part.kind]);
      icon.setAttribute("stroke-width", "1.8");
      icon.setAttribute("stroke-linecap", "round");
      icon.setAttribute("stroke-linejoin", "round");
      const path = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      path.setAttribute("d", CLUSTER_COUNT_PATHS[part.kind]);
      icon.append(path);
      segment.append(icon, document.createTextNode(String(part.count)));
      content.append(segment);
    });
    button.append(content);
  };
  let clusterBadge: HTMLButtonElement | undefined;
  const restoreCount = () => {
    if (!clusterBadge) return;
    const anchor = geometry.countBadge;
    if (!anchor) {
      clusterBadge.style.display = "none";
      return;
    }
    clusterBadge.style.display = "flex";
    clusterBadge.style.color = clusterCountPaint.ink;
    clusterBadge.style.left = `${center + anchor.offset.x - anchor.width / 2}px`;
    clusterBadge.style.top = `${center + anchor.offset.y - Math.max(44, anchor.height) / 2}px`;
    clusterBadge.style.right = "auto";
    clusterBadge.style.bottom = "auto";
    clusterBadge.style.width = `${anchor.width}px`;
    clusterBadge.style.height = `${Math.max(44, anchor.height)}px`;
    clusterBadge.style.font = `700 ${anchor.fontSize}px/${anchor.height - 2}px system-ui`;
    renderCount(clusterBadge, anchor.parts, anchor.fontSize, anchor.height);
    clusterBadge.setAttribute(
      "aria-label",
      `${clusterCountAccessibilityLabel(anchor.peopleCount, anchor.beaconTotal, anchor.planningTotal)}. Nearby does not mean attending. ${presentation.group.members.length <= 5 ? "Choose from nearby items" : "Open searchable cluster explorer"}`,
    );
  };
  if (geometry.countBadge) {
    clusterBadge = document.createElement("button");
    clusterBadge.type = "button";
    // Keep the painted count anchored while the whole row accepts taps.
    clusterBadge.style.cssText = "position:absolute;align-items:center;justify-content:center;border:0;background:transparent;z-index:40;cursor:pointer;pointer-events:auto;";
    clusterBadge.dataset.testid = "map-cluster-count";
    clusterBadge.dataset.clusterCount = "true";
    clusterBadge.style.minWidth = "0";
    clusterBadge.style.padding = "0";
    clusterBadge.style.boxSizing = "border-box";
    clusterBadge.onclick = (event) => {
      event.stopPropagation();
      if (!explorer) return items[0]?.click();
      options.open(
        geometry.countBadge?.activation === "friends" ? "Friends" : undefined,
      );
    };
    node.append(clusterBadge);
    restoreCount();
  }
  node.addEventListener(
    "click",
    (event) => {
      if (
        (event.target as HTMLElement).closest(
          '[data-friends="true"],[data-cluster-count="true"]',
        )
      )
        return;
      if (explorer) {
        event.preventDefault();
        event.stopImmediatePropagation();
        event.stopPropagation();
        options.open(geometry.friendsOnly ? "Friends" : undefined);
      } else if (!(event.target as HTMLElement).closest("[data-member-id]")) {
        event.stopPropagation();
        items[0]?.click();
      }
    },
    true,
  );
  node.addEventListener("keydown", (event) => {
    if (
      explorer &&
      (event.key === "Enter" || event.key === " ") &&
      event.target === node
    ) {
      event.preventDefault();
      event.stopPropagation();
      options.open(geometry.friendsOnly ? "Friends" : undefined);
    }
  });
  return { node, size };
}
