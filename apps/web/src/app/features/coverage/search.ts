/** Canonical decomposition, combining marks removed, lowercase: "ozlem" finds "Özlem"; "krueger" does not find "Krüger" (Definitions). */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** The trimmed query; empty after trimming means no query. */
export const queryOf = (raw: string) => raw.trim();

export function isMatch(displayName: string, query: string): boolean {
  const trimmed = queryOf(query);
  return trimmed === '' || fold(displayName).includes(fold(trimmed));
}

/** Loaded data only: the query is filtered here and sent nowhere (AC-275). */
export function filterByName<T>(entries: readonly T[], nameOf: (entry: T) => string, query: string): T[] {
  return queryOf(query) === '' ? [...entries] : entries.filter((entry) => isMatch(nameOf(entry), query));
}
