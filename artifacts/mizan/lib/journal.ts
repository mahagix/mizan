import type { JournalEntry, JournalKind } from './types';

export const JOURNAL_KINDS: { value: JournalKind; label: string; icon: string }[] = [
  { value: 'entry', label: 'Dagbog', icon: 'edit-3' },
  { value: 'intention', label: 'Morgenintention', icon: 'sunrise' },
  { value: 'reflection', label: 'Aftenrefleksion', icon: 'moon' },
  { value: 'gratitude', label: 'Taknemmelighed', icon: 'heart' },
  { value: 'lesson', label: 'Lære', icon: 'book' },
  { value: 'decision', label: 'Beslutning', icon: 'git-branch' },
  { value: 'achievement', label: 'Præstation', icon: 'award' },
];

export const kindLabel = (k: JournalKind) => JOURNAL_KINDS.find((x) => x.value === k)?.label ?? 'Dagbog';

export function parseTags(s: string): string[] {
  return Array.from(
    new Set(
      s
        .split(/[,#]/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

export interface JournalFilter {
  query: string;
  kind: JournalKind | 'all';
  tag: string | null;
  /** YYYY-MM or null for all */
  month: string | null;
}

export function filterJournal(entries: JournalEntry[], f: JournalFilter): JournalEntry[] {
  const q = f.query.trim().toLowerCase();
  return entries
    .filter((e) => f.kind === 'all' || e.kind === f.kind)
    .filter((e) => !f.tag || e.tags.includes(f.tag))
    .filter((e) => !f.month || e.date.startsWith(f.month))
    .filter((e) => !q || e.title.toLowerCase().includes(q) || e.body.toLowerCase().includes(q) || e.tags.some((t) => t.includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export function allTags(entries: JournalEntry[]): string[] {
  return Array.from(new Set(entries.flatMap((e) => e.tags))).sort();
}
