import { describe, expect, it } from 'vitest';
import { filterJournal, parseTags } from '../journal';
import { inspirationFor, INSPIRATIONS } from '../content';
import type { JournalEntry } from '../types';

const e = (p: Partial<JournalEntry>): JournalEntry => ({
  id: 'j', date: '2026-12-15', kind: 'entry', title: '', body: '', tags: [], photos: [], createdAt: '2026-12-15T10:00:00Z', updatedAt: '', ...p,
});

describe('journal', () => {
  it('parses and de-duplicates tags', () => {
    expect(parseTags('Familie, #arbejde,familie')).toEqual(['familie', 'arbejde']);
  });
  it('filters by query, kind, tag and month, newest first', () => {
    const list = [
      e({ id: 'a', date: '2026-11-02', body: 'Tålmodighed i dag', tags: ['familie'] }),
      e({ id: 'b', date: '2026-12-10', kind: 'gratitude', body: 'Tak for helbred' }),
      e({ id: 'c', date: '2026-12-12', body: 'Arbejde', tags: ['arbejde'] }),
    ];
    expect(filterJournal(list, { query: '', kind: 'all', tag: null, month: null }).map((x) => x.id)).toEqual(['c', 'b', 'a']);
    expect(filterJournal(list, { query: 'tålmod', kind: 'all', tag: null, month: null }).map((x) => x.id)).toEqual(['a']);
    expect(filterJournal(list, { query: '', kind: 'gratitude', tag: null, month: null }).map((x) => x.id)).toEqual(['b']);
    expect(filterJournal(list, { query: '', kind: 'all', tag: 'arbejde', month: null }).map((x) => x.id)).toEqual(['c']);
    expect(filterJournal(list, { query: '', kind: 'all', tag: null, month: '2026-11' }).map((x) => x.id)).toEqual(['a']);
  });
});

describe('content', () => {
  it('every verse and hadith carries a source reference', () => {
    for (const i of INSPIRATIONS) {
      expect(i.source.length).toBeGreaterThan(5);
      if (i.kind === 'quran') expect(i.source).toMatch(/^Koranen, .+ \d+:\d+/);
      if (i.kind === 'hadith') expect(i.source).toMatch(/\d/);
    }
  });
  it('picks a stable inspiration per day', () => {
    expect(inspirationFor('2026-12-15')).toBe(inspirationFor('2026-12-15'));
  });
});
