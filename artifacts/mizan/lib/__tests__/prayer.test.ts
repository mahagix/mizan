import { describe, expect, it } from 'vitest';
import { computePrayerTimes, nextPrayer } from '../prayer';

const CPH = { latitude: 55.6761, longitude: 12.5683, method: 'MWL' as const, asr: 'standard' as const };
const utcMinutes = (d: Date) => d.getUTCHours() * 60 + d.getUTCMinutes();

describe('prayer times (Copenhagen)', () => {
  it('equinox times are in the expected range and ordered', () => {
    const t = computePrayerTimes(new Date(2026, 2, 20), CPH);
    // Solar noon in Copenhagen around 20 March is ~11:17 UTC
    expect(utcMinutes(t.dhuhr)).toBeGreaterThan(11 * 60 + 10);
    expect(utcMinutes(t.dhuhr)).toBeLessThan(11 * 60 + 25);
    // Sunrise ~05:10 UTC, sunset ~17:25 UTC
    expect(Math.abs(utcMinutes(t.sunrise) - (5 * 60 + 10))).toBeLessThan(15);
    expect(Math.abs(utcMinutes(t.maghrib) - (17 * 60 + 25))).toBeLessThan(15);
    const order = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map((d) => d.getTime());
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('midsummer still yields valid Fajr and Isha via the high-latitude rule', () => {
    const t = computePrayerTimes(new Date(2026, 5, 21), CPH);
    for (const d of Object.values(t)) expect(Number.isNaN(d.getTime())).toBe(false);
    expect(t.fajr.getTime()).toBeLessThan(t.sunrise.getTime());
    expect(t.isha.getTime()).toBeGreaterThan(t.maghrib.getTime());
  });

  it('Hanafi Asr is later than standard', () => {
    const d = new Date(2026, 9, 1);
    const std = computePrayerTimes(d, CPH);
    const han = computePrayerTimes(d, { ...CPH, asr: 'hanafi' });
    expect(han.asr.getTime()).toBeGreaterThan(std.asr.getTime());
  });

  it('nextPrayer finds the upcoming prayer or null after Isha', () => {
    const t = computePrayerTimes(new Date(2026, 2, 20), CPH);
    expect(nextPrayer(t, new Date(t.dhuhr.getTime() - 60000))).toBe('dhuhr');
    expect(nextPrayer(t, new Date(t.isha.getTime() + 60000))).toBeNull();
  });
});
