import { useState } from "react";
import { Bell, BellOff, Check, Clock3 } from "lucide-react-native";
import { Button, IconButton, Sheet, Txt, useTheme } from "@/src/shared/ui";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { ActionRow, MenuGroup } from "@/src/shared/ContextMenu";
import {
  isMuted,
  muteHours,
  notificationPreference,
  type NotificationScope,
} from "./notificationPreferences";

export function NotificationMenu({ scope, target, compact = false }: {
  scope: NotificationScope;
  target: string;
  compact?: boolean;
}) {
  const { data, userId, act } = useBeacon();
  const { colors } = useTheme();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!userId || data.viewer_id !== userId || !(data.is_demo || data.capabilities?.smart_notifications)) return null;
  const value = notificationPreference(data, userId, scope, target);
  const muted = isMuted(value, now);
  const thread = scope === "planning" ? data.planning_threads.find((row) => row.id === target) : undefined;
  const inheritedMute = thread?.audience === "squad" && !!thread.audience_id &&
    isMuted(notificationPreference(data, userId, "squad_planning", thread.audience_id), now);
  const planning = scope === "planning" || scope === "squad_planning";
  const label = planning ? "Planning notifications" : "Chat notifications";
  const Icon = muted || inheritedMute ? BellOff : Bell;
  async function save(mode?: "all" | "mentions", duration?: number | "forever") {
    setBusy(true);
    setError("");
    try {
      await act("set_notification_preference", { scope, target_id: target, mode, duration });
      setOpen(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save notifications.");
    } finally {
      setBusy(false);
    }
  }
  const show = () => {
    setError("");
    setOpen(true);
  };
  return <>
    {compact
      ? <IconButton label={muted || inheritedMute ? `${label}, muted` : label} onPress={show}><Icon size={20} color={colors.muted} /></IconButton>
      : <Button compact secondary title={muted || inheritedMute ? `${label} · Muted` : label} onPress={show} />}
    <Sheet title={label} visible={open} onClose={() => setOpen(false)}>
      <Txt muted>{muted
        ? value?.muted_indefinitely ? "Muted until you unmute." : `Muted until ${new Date(value!.mute_until!).toLocaleString()}.`
        : inheritedMute ? "Muted by your Squad settings." : planning ? "Planning alerts are on." : value?.mode === "all" ? "All messages" : "Mentions & replies only"}</Txt>
      {planning ? null : <>
        <Button compact secondary title="All messages" disabled={busy} onPress={() => void save("all")} />
        <Button compact secondary title="Mentions & replies only" disabled={busy} onPress={() => void save("mentions")} />
      </>}
      {planning ? (
        <MenuGroup>
          {muted && <ActionRow label="Unmute" icon={<Bell size={17} color={colors.primary} />} disabled={busy} onPress={() => void save()} />}
          {muteHours.map((hours) => (
            <ActionRow key={hours} label={`Mute for ${hours} ${hours === 1 ? "hour" : "hours"}`}
              icon={<Clock3 size={17} color={colors.muted} />} disabled={busy} onPress={() => void save("all", hours)} />
          ))}
          <ActionRow label="Mute until I unmute" icon={<BellOff size={17} color={colors.muted} />}
            selected={muted && !!value?.muted_indefinitely}
            trailing={muted && value?.muted_indefinitely ? <Check size={17} color={colors.primary} aria-hidden /> : undefined}
            disabled={busy}
            onPress={() => void save("all", "forever")} />
        </MenuGroup>
      ) : <>
      {muted ? <Button compact secondary title="Unmute" disabled={busy} onPress={() => void save()} /> : null}
      {muteHours.map((hours) => <Button key={hours} compact secondary title={`Mute for ${hours} ${hours === 1 ? "hour" : "hours"}`} disabled={busy} onPress={() => void save(undefined, hours)} />)}
      <Button compact secondary title="Mute until I unmute" disabled={busy} onPress={() => void save(undefined, "forever")} />
      </>}
      {error ? <Txt>{error}</Txt> : null}
    </Sheet>
  </>;
}
