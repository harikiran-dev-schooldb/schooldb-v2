// Keep optimistic revisions strictly increasing even for same-millisecond writes.
export function nextVaultRevision(previous: Date, now = Date.now()): Date {
  return new Date(Math.max(now, previous.getTime() + 1));
}
