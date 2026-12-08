'use strict';

/**
 * Logique pure (sans dépendance à VS Code) du calendrier tarifaire DeepSeek.
 *
 * Règle officielle (api-docs.deepseek.com/quick_start/pricing) :
 *   - heures de POINTE : 01:00-04:00 et 06:00-10:00 UTC, du lundi au vendredi,
 *     hors jours fériés chinois ;
 *   - tout le reste est en heures CREUSES (tarif moitié prix), week-ends et
 *     jours fériés chinois compris.
 */

const MINUTES_PER_DAY = 1440;
const DEFAULT_PEAK_RANGES = ['01:00-04:00', '06:00-10:00'];
const SEARCH_DAYS = 21;

const PEAK = 'peak';
const OFF_PEAK = 'offpeak';

function parseTime(value) {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(value).trim());
  if (!match) {
    return null;
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/** "01:00-04:00" -> { start, end, spec } (end reporté à +1440 si plage à cheval sur minuit). */
function parseRange(spec) {
  const text = String(spec).trim();
  const parts = text.split('-');
  if (parts.length !== 2) {
    return null;
  }
  const start = parseTime(parts[0]);
  const end = parseTime(parts[1]);
  if (start === null || end === null) {
    return null;
  }
  return { start, end: end <= start ? end + MINUTES_PER_DAY : end, spec: text };
}

function utcDateKey(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeOptions(options = {}) {
  const rawRanges =
    Array.isArray(options.peakRanges) && options.peakRanges.length > 0
      ? options.peakRanges
      : DEFAULT_PEAK_RANGES;
  const ranges = rawRanges.map(parseRange).filter(Boolean);
  const holidays = new Set(
    (Array.isArray(options.holidays) ? options.holidays : [])
      .map((d) => String(d).trim())
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
  );
  return {
    ranges,
    holidays,
    weekdaysOnly: options.weekdaysOnly !== false,
  };
}

function containsMinute(minute, range) {
  if (range.end <= MINUTES_PER_DAY) {
    return minute >= range.start && minute < range.end;
  }
  // Plage à cheval sur minuit : elle se termine le lendemain.
  return minute >= range.start || minute + MINUTES_PER_DAY < range.end;
}

/** Sommes-nous en heures de pointe pour cet instant (Date) ? */
function isPeak(date, options = {}) {
  const opts = normalizeOptions(options);
  const weekday = date.getUTCDay();
  if (opts.weekdaysOnly && (weekday === 0 || weekday === 6)) {
    return false;
  }
  if (opts.holidays.has(utcDateKey(date))) {
    return false;
  }
  const minute = date.getUTCHours() * 60 + date.getUTCMinutes();
  return opts.ranges.some((range) => containsMinute(minute, range));
}

/** Instant du prochain changement d'état (minute pleine), ou null. */
function nextTransition(date, options = {}) {
  const currentPeak = isPeak(date, options);
  const start = new Date(Math.floor(date.getTime() / 60000) * 60000 + 60000);
  for (let i = 0; i < MINUTES_PER_DAY * SEARCH_DAYS; i += 1) {
    const moment = new Date(start.getTime() + i * 60000);
    if (isPeak(moment, options) !== currentPeak) {
      return {
        at: moment,
        from: currentPeak ? PEAK : OFF_PEAK,
        to: currentPeak ? OFF_PEAK : PEAK,
      };
    }
  }
  return null;
}

/** État tarifaire complet à un instant donné. */
function evaluate(date = new Date(), options = {}) {
  const opts = normalizeOptions(options);
  const peak = isPeak(date, opts);
  return {
    at: date,
    peak,
    state: peak ? PEAK : OFF_PEAK,
    discountPercent: peak ? 0 : 50,
    next: nextTransition(date, opts),
    ranges: opts.ranges.map((r) => r.spec),
    weekdaysOnly: opts.weekdaysOnly,
  };
}

module.exports = {
  DEFAULT_PEAK_RANGES,
  MINUTES_PER_DAY,
  PEAK,
  OFF_PEAK,
  evaluate,
  isPeak,
  nextTransition,
  normalizeOptions,
  parseRange,
  parseTime,
  utcDateKey,
};
