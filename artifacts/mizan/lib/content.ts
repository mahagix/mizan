/**
 * Curated daily inspiration. Religious texts carry a source reference.
 * Danish wordings are explanatory renderings of the meaning, not scripture
 * itself — the UI states this and points to the reference so it can be
 * verified against a recognised translation. Nothing here is AI-generated.
 */
export type InspirationKind = 'quran' | 'hadith' | 'reflection';

export interface Inspiration {
  kind: InspirationKind;
  text: string;
  source: string;
}

export const INSPIRATIONS: Inspiration[] = [
  { kind: 'quran', text: 'Allah pålægger ikke nogen sjæl mere, end den kan bære.', source: 'Koranen, Al-Baqarah 2:286' },
  { kind: 'hadith', text: 'Handlinger bedømmes efter intentionerne, og enhver får det, som han havde til hensigt.', source: 'Sahih al-Bukhari 1; Sahih Muslim 1907' },
  { kind: 'reflection', text: 'Begynd med det vigtigste. Resten af dagen bliver lettere at bære.', source: 'MIZAN-refleksion · ikke religiøs tekst' },
  { kind: 'quran', text: 'Sandelig, med vanskeligheden følger lettelse. Sandelig, med vanskeligheden følger lettelse.', source: 'Koranen, Ash-Sharh 94:5–6' },
  { kind: 'hadith', text: 'De handlinger, Allah holder mest af, er de mest regelmæssige, selv om de er små.', source: 'Sahih al-Bukhari 6464; Sahih Muslim 783' },
  { kind: 'reflection', text: 'En god dag måles ikke i perfektion, men i små, ærlige skridt.', source: 'MIZAN-refleksion · ikke religiøs tekst' },
  { kind: 'quran', text: 'Det er i ihukommelsen af Allah, at hjerterne finder ro.', source: 'Koranen, Ar-Ra’d 13:28' },
  { kind: 'hadith', text: 'Den bedste blandt jer er den, der er bedst over for sin familie.', source: 'Jami‘ at-Tirmidhi 3895' },
  { kind: 'reflection', text: 'Nærvær er en gave. Læg telefonen væk, når familien taler.', source: 'MIZAN-refleksion · ikke religiøs tekst' },
  { kind: 'quran', text: 'O I, som tror! Søg hjælp i tålmodighed og bøn. Allah er med de tålmodige.', source: 'Koranen, Al-Baqarah 2:153' },
  { kind: 'hadith', text: 'Den stærke er ikke den, der vinder i brydekamp, men den, der behersker sig selv i vrede.', source: 'Sahih al-Bukhari 6114; Sahih Muslim 2609' },
  { kind: 'quran', text: 'Og den, der sætter sin lid til Allah, ham er Han tilstrækkelig.', source: 'Koranen, At-Talaq 65:3' },
];

export const INSPIRATION_LABELS: Record<InspirationKind, string> = {
  quran: 'Koranvers',
  hadith: 'Hadith',
  reflection: 'Refleksion',
};

export function inspirationFor(dayKey: string): Inspiration {
  let hash = 0;
  for (let i = 0; i < dayKey.length; i++) hash = (hash * 31 + dayKey.charCodeAt(i)) >>> 0;
  return INSPIRATIONS[hash % INSPIRATIONS.length];
}
