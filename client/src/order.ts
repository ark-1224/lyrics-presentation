/** The new order after moving one item up (-1) or down (+1), or null at either end of the list. */
export function moveBy<T>(items: readonly T[], index: number, delta: -1 | 1): T[] | null {
  const to = index + delta;
  if (index < 0 || index >= items.length || to < 0 || to >= items.length) return null;
  const next = [...items];
  [next[index], next[to]] = [next[to]!, next[index]!];
  return next;
}

/** How many songs have this video as their background. */
export const usageCount = (songs: readonly { videoId: number | null }[], videoId: number) => songs.filter((s) => s.videoId === videoId).length;
