import { useEffect, useRef, useState } from "react";
export function useNow(intervalMs = 30000, enabled = true) {
  const [now, setNow] = useState(() => Date.now());
  const wasEnabled = useRef(enabled);
  useEffect(() => {
    const resumed = enabled && !wasEnabled.current;
    wasEnabled.current = enabled;
    if (!enabled) return;
    if (resumed) setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [enabled, intervalMs]);
  return now;
}
