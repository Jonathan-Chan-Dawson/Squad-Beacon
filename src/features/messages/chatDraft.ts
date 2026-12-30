/** A single conversation owns its text. The message list only needs to know if it's empty. */
export function createChatDraft(scope: string) {
  const listeners = new Set<() => void>();
  let text = "";
  const update = (next: string) => {
    if (next === text) return;
    text = next;
    for (const notify of listeners) notify();
  };
  return {
    scope,
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    read: () => text,
    empty: () => !text,
    update,
    clearSubmitted: (body: string) => {
      if (text.trim() === body) update("");
    },
  };
}
export type ChatDraft = ReturnType<typeof createChatDraft>;
