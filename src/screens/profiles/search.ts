// Search and source filter for the profile list. Pure functions, no React.
import type { MockProfile, ProfileSource } from "@/mock/profiles";

export type SourceFilter = "all" | ProfileSource;
export const FILTERS: SourceFilter[] = ["all", "roleplay", "own"];
export const isFilter = (v: unknown): v is SourceFilter => typeof v === "string" && (FILTERS as string[]).includes(v);

/** Case-insensitive substring match on the name. An empty query matches everything. */
export function filterProfiles(list: MockProfile[], query: string, source: SourceFilter): MockProfile[] {
  const q = query.trim().toLocaleLowerCase("uk");
  return list.filter(
    (p) => (source === "all" || p.source === source) && (q === "" || p.name.toLocaleLowerCase("uk").includes(q)),
  );
}

/** Splits a name around the first match, so the matched part can be coloured. */
export function splitMatch(name: string, query: string): { before: string; hit: string; after: string } {
  const q = query.trim();
  if (!q) return { before: name, hit: "", after: "" };
  const i = name.toLocaleLowerCase("uk").indexOf(q.toLocaleLowerCase("uk"));
  if (i < 0) return { before: name, hit: "", after: "" };
  return { before: name.slice(0, i), hit: name.slice(i, i + q.length), after: name.slice(i + q.length) };
}

/**
 * The profile before (-1) or after (+1) `id` among `ids`, for the editor's previous and next arrows. The ends do not wrap, so the arrows can
 * be shown as unavailable; an id that is not in the list (it was filtered out while editing) steps from the start or the end of the list.
 */
export function neighbour(ids: string[], id: string, dir: -1 | 1): string | null {
  if (ids.length === 0) return null;
  const i = ids.indexOf(id);
  if (i < 0) return dir === 1 ? ids[0] : ids[ids.length - 1];
  return ids[i + dir] ?? null;
}

/** Counts per filter, for the "Roleplay 8" style labels. */
export function countBySource(list: MockProfile[]): Record<SourceFilter, number> {
  const c: Record<SourceFilter, number> = { all: list.length, roleplay: 0, own: 0 };
  for (const p of list) c[p.source] += 1;
  return c;
}

/** The cards of the import dialog that match what was typed: by name or card title. A narrator that matches keeps its members, and a member
 *  that matches keeps its narrator, so a shown row is never orphaned. */
export function shownImports<T extends { id: string; name: string; card?: string; parent?: string }>(entries: T[], query: string): T[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return entries;
  const hits = new Set(entries.filter((e) => e.name.toLocaleLowerCase().includes(q) || (e.card ?? "").toLocaleLowerCase().includes(q)).map((e) => e.id));
  const parents = new Set(entries.filter((e) => e.parent && hits.has(e.id)).map((e) => e.parent));
  return entries.filter((e) => hits.has(e.id) || (!!e.parent && hits.has(e.parent)) || parents.has(e.id));
}
