/** Shared phone-first map preview dimensions. */
export const mapTooltip = {
  width: 292,
  maxHeight: 336,
  beaconWidth: 330,
  beaconMaxHeight: 440,
  padding: 10,
  gap: 2,
  radius: 18,
  titleSize: 16,
  detailSize: 12,
  avatarSize: 36,
  markerGap: 34,
  beaconMarkerClearance: { above: 104, below: 44 },
  pointerSize: 12,
  duration: 180,
  actionHeight: 44,
  actionTextSize: 13,
  actionPadding: 9,
  actionRadius: 15,
  closeWidth: 44,
  iconSize: 18,
  controlRailWidth: 64,
  controlRailHeight: 160,
} as const;

// Keep the projected marker above the card, clear of the header.
export function beaconPreviewPadding(height: number, previewHeight: number) {
  const { above, below } = mapTooltip.beaconMarkerClearance;
  return Math.min(previewHeight + below, Math.max(0, height - 2 * (above + mapTooltip.padding)));
}
