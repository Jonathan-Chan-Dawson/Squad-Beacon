import { RowChevron } from "@/src/shared/RowChevron";
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, Share, Text, TextInput, View } from "react-native";
import { requireOptionalNativeModule } from "expo";
import Svg, { Path, Rect } from "react-native-svg";
import QRCode from "qrcode";
import { CalendarClock, Copy, Dices, Eye, Link2, QrCode, Radio, RadioTower, Route, Settings2, Share2, StickyNote, Users, Vote } from "lucide-react-native";
import { planningKindLabels } from "@/src/features/planning/planningLabels";
import { useBeacon } from "@/src/shared/store";
import { ActionRow, MenuGroup } from "@/src/shared/ContextMenu";
import { Action, Button, Chips, Field, Sheet, Txt, useTheme } from "@/src/shared/ui";
import { useNow } from "@/src/shared/useNow";
import { guestSharingOrigin, manageGuestAccess } from "./guestTransport";

type Settings = {
  enabled: boolean;
  access?: "preview" | "participate";
  expires_at?: string | null;
  preview_title?: string;
  preview_description?: string;
  area_label?: string;
  url?: string;
  needs_replacement?: boolean;
  stop_ids?: string[];
};
type Guest = { id: string; name: string; response: string; approved: boolean };

export type GuestShareProps = {
  visible: boolean; onClose: () => void; target: string; title: string;
  kind?: "beacon" | "decision" | "plan" | "status";
  stops?: { id: string; title: string }[];
  statusText?: string;
  expiresAt?: string;
  readOnly?: boolean;
};

export function GuestShareSheet(props: GuestShareProps) {
  const { userId, viewerEpoch } = useBeacon();
  // Destroy invitation tokens and draft settings when ownership changes or
  // the sheet closes, before another account can see or reuse them.
  return props.visible ? <GuestShareSession key={`${userId}:${viewerEpoch}:${props.kind}:${props.target}:${props.title}`} {...props} /> : null;
}

export function GuestShareButton({ label = "Share invitation", ...props }: Omit<GuestShareProps, "visible" | "onClose"> & { label?: string }) {
  const { data } = useBeacon();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  if (!guestSharingOrigin() || !(props.kind && props.kind !== "beacon" ? data.capabilities?.guest_planning : data.capabilities?.guest_sharing)) return null;
  return <><Button secondary compact title={label} icon={<Share2 size={16} color={colors.primary} />} onPress={() => setOpen(true)} /><GuestShareSheet {...props} visible={open} onClose={() => setOpen(false)} /></>;
}

function GuestShareSession({ visible, onClose, target, title, kind = "beacon", stops = [], statusText, expiresAt, readOnly = false }: GuestShareProps) {
  const { data, userId, getViewerEpoch, viewerEpoch, refresh } = useBeacon();
  const { colors, styles } = useTheme();
  const now = useNow();
  const planningKind = kind === "decision" ? data.planning_threads.find((thread) => thread.id === target)?.kind : undefined;
  const typeLabel = planningKind ? planningKindLabels[planningKind] : ({ beacon: "Beacon", decision: "Decision", plan: "Plan", status: "Status Note" })[kind];
  const ItemIcon = planningKind ? ({ ping: Radio, time: CalendarClock, vote: Vote, draw: Dices })[planningKind]
    : ({ beacon: RadioTower, decision: Link2, plan: Route, status: StickyNote })[kind];
  const heroInk = colors.textPrimary;
  const [settings, setSettings] = useState<Settings | null>(null);
  const [link, setLink] = useState("");
  const [panel, setPanel] = useState<"menu" | "settings" | "qr" | "attendance" | "replace">("menu");
  const [access, setAccess] = useState<"preview" | "participate">("preview");
  const [expiry, setExpiry] = useState<"7 days" | "30 days" | "No expiry" | "1 hour" | "Until note ends">(kind === "status" ? "1 hour" : "7 days");
  const [selectedStops, setSelectedStops] = useState<string[]>([]);
  const [expiryChanged, setExpiryChanged] = useState(false);
  const [previewTitle, setPreviewTitle] = useState(title);
  const [description, setDescription] = useState("");
  const [area, setArea] = useState("");
  const [guests, setGuests] = useState<Guest[]>([]);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const current = useRef({ userId, viewerEpoch, target, visible });
  useLayoutEffect(() => {
    current.current = { userId, viewerEpoch, target, visible };
    return () => { current.current.visible = false; };
  }, [userId, viewerEpoch, target, visible]);

  const request = useCallback(async <T,>(body: Record<string, unknown>): Promise<T> => {
    const actor = userId, epoch = getViewerEpoch(), requestedTarget = target;
    if (!actor) throw new Error("Sign in to manage sharing.");
    const assertCurrent = () => {
      if (current.current.userId !== actor || getViewerEpoch() !== epoch || current.current.target !== requestedTarget || !current.current.visible)
        throw new Error("Your account or invitation changed. Reopen sharing.");
    };
    return manageGuestAccess<T>(actor, body, assertCurrent);
  }, [userId, getViewerEpoch, target]);
  const run = useCallback(async (work: () => Promise<void>) => {
    if (lock.current) return;
    const snapshot = current.current;
    lock.current = true; setBusy(true); setMessage("");
    try { await work(); }
    catch (error) {
      if (current.current.userId === snapshot.userId && current.current.viewerEpoch === snapshot.viewerEpoch && current.current.target === snapshot.target && current.current.visible)
        setMessage((error as Error).message);
    } finally { lock.current = false; setBusy(false); }
  }, []);
  const readSettings = useCallback(async () => {
    const result = await request<Settings>({ action: "share", command: "read", kind, target });
    if (result.url && !result.url.startsWith(`${guestSharingOrigin()}/g/`)) throw new Error("The invitation address is unavailable.");
    setLink(result.url ?? "");
    setSettings(result); setAccess(result.access ?? "preview");
    setPreviewTitle(result.preview_title ?? title); setDescription(result.preview_description ?? ""); setArea(result.area_label ?? "");
    setSelectedStops(result.stop_ids ?? []);
    setExpiry(result.enabled && !result.expires_at && kind !== "status" ? "No expiry" : kind === "status" ? "1 hour" : "7 days");
    setExpiryChanged(false);
    return result;
  }, [kind, request, target, title]);
  useEffect(() => {
    void run(async () => { await readSettings(); });
  }, [readSettings, run]);

  const expired = !!settings?.expires_at && Date.parse(settings.expires_at) <= now;
  const readyToShare = settings?.enabled && !!link && !expired;
  const hasGuestResponses = !!settings && (kind === "beacon" || kind === "decision");
  const accessSummary = settings?.access === "participate" ? "Verified guests can respond" : "View only";
  const expirySummary = settings?.expires_at ? `Expires ${new Date(settings.expires_at).toLocaleDateString()}` : "No expiry";
  const linkSummary = !settings ? (busy ? "Checking guest access…" : "Guest access status unavailable")
    : expired ? "Link expired"
    : settings.needs_replacement ? "Link needs replacing"
    : settings.enabled ? `${accessSummary} · ${expirySummary}` : "Guest access is off";
  const primaryLabel = readyToShare ? "Share guest link"
    : !settings ? (busy ? "Checking guest access…" : "Retry")
    : expired ? "Renew guest link"
    : settings.enabled ? "Review guest link" : "Set up guest link";

  const loadSettings = () => run(async () => {
    await readSettings();
    setPanel("settings");
  });
  const saveSettings = (replace = false) => run(async () => {
    const keepExpiry = settings?.enabled && !expiryChanged &&
      (!settings.expires_at || Date.parse(settings.expires_at) > Date.now());
    const expires = keepExpiry ? settings.expires_at ?? null : kind === "status"
      ? new Date(Math.min(Date.parse(expiresAt ?? ""), expiry === "1 hour" ? Date.now() + 3600000 : Infinity)).toISOString()
      : expiry === "No expiry" ? null : new Date(Date.now() + (expiry === "7 days" ? 7 : 30) * 86400000).toISOString();
    const result = await request<Settings>({ action: "share", command: replace ? "regenerate" : settings?.enabled ? "update" : "enable", kind, target,
      settings: { access: readOnly || kind === "plan" || kind === "status" ? "preview" : access, expires_at: expires, preview_title: previewTitle.trim(), preview_description: description.trim(), area_label: area.trim(), stop_ids: selectedStops, ...(kind === "status" ? {status_text:statusText} : {}) } });
    if (result.url && !result.url.startsWith(`${guestSharingOrigin()}/g/`)) throw new Error("A secure invitation could not be created.");
    setSettings(result); setLink(result.url ?? ""); setExpiryChanged(false); setPanel("menu");
    setMessage(replace ? "Invitation link replaced." : "Guest settings saved.");
  });
  const needLink = (work: (url: string) => Promise<void>) => run(async () => {
    const result = await readSettings();
    if (!result.url || (result.expires_at && Date.parse(result.expires_at) <= Date.now())) { setPanel("settings"); return; }
    await work(result.url);
  });
  const copy = async (url: string) => {
    // Older development clients can still share and select links manually.
    const supported = Platform.OS === "web" || requireOptionalNativeModule("ExpoClipboard");
    const copied = supported && await import("expo-clipboard")
      .then((clipboard) => clipboard.setStringAsync(url))
      .catch(() => false);
    setMessage(copied ? "Link copied." : "Select and copy your invitation link below.");
  };
  const shareLink = () => needLink(async (url) => {
    if (Platform.OS !== "web") {
      await Share.share({ title, message: `${title}\n${url}`, url });
      return;
    }
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    await copy(url);
  });
  const loadGuests = () => run(async () => {
    const result = await request<{ guests: Guest[] }>({ action: "attendance", kind, target, command: "read" });
    setGuests(result.guests); setPanel("attendance");
  });
  const updateGuest = (participant: string, command: "approve" | "remove") => run(async () => {
    const result = await request<{ guests: Guest[] }>({ action: "attendance", kind, target, participant, command });
    setGuests(result.guests); await refresh();
  });
  const qr = link && panel === "qr" ? QRCode.create(link, { errorCorrectionLevel: "M" }) : null;
  let qrPath = "";
  if (qr) for (let row = 0; row < qr.modules.size; row++) for (let col = 0; col < qr.modules.size; col++)
    if (qr.modules.get(row, col)) qrPath += `M${col + 4} ${row + 4}h1v1h-1z`;

  return <Sheet title="Share invitation" visible={visible} onClose={onClose}>
    <View style={{ gap: 12 }}>
      {panel === "menu" ? <>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 13, borderRadius: 18, overflow: "hidden", backgroundColor: colors.primaryContainer }}>
          <View pointerEvents="none" aria-hidden style={{ position: "absolute", width: 122, height: 122, borderRadius: 61, borderWidth: 1, borderColor: heroInk + "24", right: -30, top: -54 }} />
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: heroInk + "35" }}>
            <ItemIcon size={22} color={heroInk} aria-hidden />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text style={[styles.label, { color: heroInk }]}>{typeLabel}</Text>
            <Text style={[styles.h2, { color: heroInk }]}>{title}</Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4 }}>
          <Link2 size={16} color={colors.muted} aria-hidden />
          <Text accessibilityLiveRegion="polite" style={[styles.muted, { flex: 1 }]}>{linkSummary}</Text>
        </View>
        <Button title={primaryLabel} icon={busy ? <ActivityIndicator size="small" color={colors.onPrimary} /> : <Share2 size={18} color={colors.onPrimary} />} disabled={busy} onPress={readyToShare ? () => void shareLink() : settings ? () => setPanel("settings") : () => void run(async () => { await readSettings(); })} />
        {readyToShare && (
          <MenuGroup title="Link options">
            <ActionRow label="Copy guest link" icon={<Copy size={18} color={colors.textSecondary} />} disabled={busy} onPress={() => void needLink(copy)} />
            <ActionRow label="QR code" icon={<QrCode size={18} color={colors.textSecondary} />} disabled={busy} onPress={() => void needLink(async () => setPanel("qr"))} />
            <ActionRow label="Preview as guest" icon={<Eye size={18} color={colors.textSecondary} />} disabled={busy}
              onPress={() => void run(() => Linking.openURL(link))} />
          </MenuGroup>
        )}
        {(readyToShare || hasGuestResponses) && (
          <MenuGroup title="Manage invitation">
            {readyToShare && <ActionRow label="Guest access settings" icon={<Settings2 size={18} color={colors.textSecondary} />} trailing={<RowChevron color={colors.muted} />} disabled={busy} onPress={() => void loadSettings()} />}
            {hasGuestResponses && <ActionRow label="Guest responses" icon={<Users size={18} color={colors.textSecondary} />} trailing={<RowChevron color={colors.muted} />} disabled={busy} onPress={() => void loadGuests()} />}
          </MenuGroup>
        )}
        {link && message.startsWith("Select and copy") ? <TextInput value={link} readOnly selectTextOnFocus accessibilityLabel="Invitation link to copy" style={styles.input} /> : null}
      </> : null}
      {panel === "settings" ? <>
        <Txt>{settings?.enabled ? "Guest access is enabled." : "Enable guest access to create an invitation."}</Txt>
        {settings?.needs_replacement && <Txt muted>This earlier link can still work, but Squad Beacon can’t recover its address. Replace it to get a new address, or keep using an existing copy.</Txt>}
        <Txt muted>Only the title, description and general area below appear outside Squad Beacon. Avoid private meeting details.</Txt>
        <Field label="Shared title" value={previewTitle} onChangeText={setPreviewTitle} maxLength={120} />
        <Field label="Shared description" value={description} onChangeText={setDescription} maxLength={500} multiline />
        <Field label="General area (optional)" value={area} onChangeText={setArea} maxLength={160} />
        {!readOnly && kind !== "plan" && kind !== "status" ? <Chips options={["View only", "Verified responses"] as const} value={access === "preview" ? "View only" : "Verified responses"} onChange={(value) => setAccess(value === "View only" ? "preview" : "participate")} /> : <Txt muted>View only</Txt>}
        <Txt muted>{!readOnly && access === "participate"
          ? "Guests verify their email to reply. Joining rules and deadlines still apply."
          : "Guests can view this invitation without signing in. They can’t reply."}</Txt>
        {settings?.expires_at && !expiryChanged && <Txt muted>{Date.parse(settings.expires_at) <= now ? "Expired" : `Expires ${new Date(settings.expires_at).toLocaleString()}`}</Txt>}
        {kind === "status" ? <><Txt>Selected text snapshot: {statusText}</Txt><Txt muted>This shares only the selected text until expiry. Live location, attachments and availability are excluded.</Txt><Chips options={["1 hour", "Until note ends"] as const} value={expiry as "1 hour" | "Until note ends"} onChange={(value) => { setExpiry(value); setExpiryChanged(true); }} /></> : <Chips options={["7 days", "30 days", "No expiry"] as const} value={expiry as "7 days" | "30 days" | "No expiry"} onChange={(value) => { setExpiry(value); setExpiryChanged(true); }} />}
        {kind === "plan" ? <><Txt>Select the stops to share. New stops remain private. Linked Beacons and decisions appear only while their organizers independently enable guest access.</Txt>{stops.map(stop => <Pressable key={stop.id} accessibilityRole="checkbox" accessibilityState={{ checked: selectedStops.includes(stop.id), disabled: busy }} disabled={busy} onPress={() => setSelectedStops(ids => ids.includes(stop.id) ? ids.filter(id => id !== stop.id) : [...ids,stop.id])} style={[styles.card,{ minHeight: 48 }]}><Txt>{selectedStops.includes(stop.id) ? "✓ " : "○ "}{stop.title}</Txt></Pressable>)}</> : null}
        <Button title={settings?.enabled ? "Save settings" : "Enable guest invitation"} disabled={busy || !previewTitle.trim() || (kind === "plan" && !selectedStops.length)} onPress={() => void saveSettings()} />
        {settings?.enabled && <Button secondary title="Replace link" disabled={busy || !previewTitle.trim() || (kind === "plan" && !selectedStops.length)} onPress={() => setPanel("replace")} />}
        {settings?.enabled ? <Button secondary title="Disable guest access" disabled={busy} onPress={() => void run(async () => {
          await request({ action: "share", command: "revoke", kind, target }); setLink(""); setSettings({ enabled: false }); setMessage("Guest access disabled. Recorded responses are preserved.");
        })} /> : null}
      </> : null}
      {panel === "replace" ? <>
        <Txt>Replace this invitation link? Existing links and QR codes will stop working.</Txt>
        <Button title="Replace invitation link" disabled={busy} onPress={() => void saveSettings(true)} />
      </> : null}
      {panel === "qr" && qr ? <>
        <View accessibilityLabel="QR invitation code" style={{ alignItems: "center", padding: 12, backgroundColor: "white" }}>
          <Svg width={230} height={230} viewBox={`0 0 ${qr.modules.size + 8} ${qr.modules.size + 8}`}><Rect width={qr.modules.size + 8} height={qr.modules.size + 8} fill="white" /><Path d={qrPath} fill="#181A1F" /></Svg>
        </View>
        <Button secondary title="Download QR flyer" onPress={() => void run(async () => { await Linking.openURL(`${link}/flyer.svg`); })} />
        <Txt muted>Disabling a link prevents future access. Downloaded flyers and cached social previews cannot be recalled.</Txt>
      </> : null}
      {panel === "attendance" ? <>
        {!guests.length ? <Txt muted>No guest responses yet.</Txt> : guests.map(guest => <View key={guest.id} style={{ gap: 6 }}>
          <Txt>{guest.name} · {guest.response === "requested" ? "Pending approval" : guest.response}</Txt>
          {guest.response === "requested" ? <Action title={`Approve ${guest.name}`} disabled={busy} run={() => updateGuest(guest.id, "approve")} /> : null}
          <Action title={`Remove ${guest.name}`} disabled={busy} run={() => updateGuest(guest.id, "remove")} />
        </View>)}
      </> : null}
      {message ? <View accessibilityRole="alert"><Txt>{message}</Txt></View> : null}
      {panel !== "menu" ? <Button secondary title={panel === "replace" ? "Back to settings" : "Back to sharing"} disabled={busy} onPress={() => setPanel(panel === "replace" ? "settings" : "menu")} /> : null}
    </View>
  </Sheet>;
}
