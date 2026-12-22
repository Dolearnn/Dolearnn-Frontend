/*
 * Whether the server is answering its requests at the moment, kept here so a
 * notice can be shown without asking anything extra. Nothing polls and nothing
 * is fetched for this: it is set by the answers the app already receives
 * (lib/api/client.ts), so a quiet site costs the database nothing.
 */

let troubled = false;
const watchers = new Set<(troubled: boolean) => void>();

/** The browser only. Module state on the server is shared between visitors. */
function set(next: boolean) {
  if (typeof window === 'undefined' || next === troubled) return;
  troubled = next;
  for (const watcher of watchers) watcher(next);
}

/** The server answered, but not with an answer: 502, 503 or 504. */
export const noteTrouble = () => set(true);

/** A request came back properly, so whatever it was has passed. */
export const noteFine = () => set(false);

export const siteTroubled = () => troubled;

/** Returns the way to stop watching, for React's clean-up. */
export function watchTrouble(watcher: (troubled: boolean) => void) {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
}
