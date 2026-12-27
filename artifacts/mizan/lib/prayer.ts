/**
 * Astronomical prayer-time calculation (adapted from the public PrayTimes.org
 * algorithm). Times are computed in UTC and returned as Date objects, so the
 * device's timezone (Europe/Copenhagen incl. daylight saving) is applied on display.
 *
 * Results are approximations and may differ from the local mosque's timetable,
 * especially at high latitudes such as Denmark in summer.
 */
import type { PrayerSettings } from './types';

const dtr = (d: number) => (d * Math.PI) / 180;
const rtd = (r: number) => (r * 180) / Math.PI;
const sin = (d: number) => Math.sin(dtr(d));
const cos = (d: number) => Math.cos(dtr(d));
const tan = (d: number) => Math.tan(dtr(d));
const arcsin = (x: number) => rtd(Math.asin(x));
const arccos = (x: number) => rtd(Math.acos(x));
const arctan2 = (y: number, x: number) => rtd(Math.atan2(y, x));
const arccot = (x: number) => rtd(Math.atan(1 / x));
const fix = (a: number, b: number) => {
  const r = a - b * Math.floor(a / b);
  return r < 0 ? r + b : r;
};

export const METHODS: Record<PrayerSettings['method'], { name: string; fajr: number; isha: number | { minutes: number } }> = {
  MWL: { name: 'Muslim World League', fajr: 18, isha: 17 },
  ISNA: { name: 'ISNA (Nordamerika)', fajr: 15, isha: 15 },
  Egypt: { name: 'Egyptian General Authority', fajr: 19.5, isha: 17.5 },
  Makkah: { name: 'Umm al-Qura, Makkah', fajr: 18.5, isha: { minutes: 90 } },
  Karachi: { name: 'University of Islamic Sciences, Karachi', fajr: 18, isha: 18 },
};

export type PrayerName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export const PRAYER_LABELS: Record<PrayerName, string> = {
  fajr: 'Fajr',
  sunrise: 'Solopgang',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

function julian(year: number, month: number, day: number): number {
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number) {
  const D = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * D, 360);
  const q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = fix(arctan2(cos(e) * sin(L), cos(L)) / 15, 24);
  const eqt = q / 15 - RA;
  const decl = arcsin(sin(e) * sin(L));
  return { decl, eqt };
}

export function computePrayerTimes(date: Date, s: Pick<PrayerSettings, 'latitude' | 'longitude' | 'method' | 'asr'>): Record<PrayerName, Date> {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const lat = s.latitude;
  const lng = s.longitude;
  const jDate = julian(y, m, d) - lng / (15 * 24);
  const method = METHODS[s.method];

  const midDay = (t: number) => {
    const eqt = sunPosition(jDate + t).eqt;
    return fix(12 - eqt, 24);
  };
  const sunAngleTime = (angle: number, t: number, ccw: boolean) => {
    const decl = sunPosition(jDate + t).decl;
    const noon = midDay(t);
    const T = (1 / 15) * arccos((-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat)));
    return noon + (ccw ? -T : T);
  };
  const asrTime = (factor: number, t: number) => {
    const decl = sunPosition(jDate + t).decl;
    const angle = -arccot(factor + tan(Math.abs(lat - decl)));
    return sunAngleTime(angle, t, false);
  };

  // Single refinement pass using rough day-portion guesses.
  const p = (h: number) => h / 24;
  const fajrA = sunAngleTime(method.fajr, p(5), true);
  const sunrise = sunAngleTime(0.833, p(6), true);
  const dhuhr = midDay(p(12));
  const asr = asrTime(s.asr === 'hanafi' ? 2 : 1, p(13));
  const sunset = sunAngleTime(0.833, p(18), false);
  const ishaA = typeof method.isha === 'number' ? sunAngleTime(method.isha, p(18), false) : NaN;

  // High-latitude adjustment (angle-based rule).
  const night = 24 - (sunset - sunrise);
  let fajr = fajrA;
  const fajrPortion = (method.fajr / 60) * night;
  if (Number.isNaN(fajr) || sunrise - fajr > fajrPortion) fajr = sunrise - fajrPortion;

  let isha: number;
  if (typeof method.isha === 'number') {
    const ishaPortion = (method.isha / 60) * night;
    isha = ishaA;
    if (Number.isNaN(isha) || isha - sunset > ishaPortion) isha = sunset + ishaPortion;
  } else {
    isha = sunset + method.isha.minutes / 60;
  }

  const toDate = (hoursLocalSolar: number) => {
    const utcHours = hoursLocalSolar - lng / 15;
    const ms = Date.UTC(y, m - 1, d) + Math.round(utcHours * 3600) * 1000;
    return new Date(ms);
  };

  return {
    fajr: toDate(fajr),
    sunrise: toDate(sunrise),
    dhuhr: toDate(dhuhr),
    asr: toDate(asr),
    maghrib: toDate(sunset),
    isha: toDate(isha),
  };
}

export function formatTime(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
}

export function nextPrayer(times: Record<PrayerName, Date>, now: Date): PrayerName | null {
  const order: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (const n of order) if (times[n].getTime() > now.getTime()) return n;
  return null;
}
