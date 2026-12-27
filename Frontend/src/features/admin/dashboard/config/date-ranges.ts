export const DEFAULT_TIMEZONE = 'Asia/Karachi';

export const DATE_RANGE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'last_7_days', label: 'Last 7 days' },
  { key: 'last_14_days', label: 'Last 14 days' },
  { key: 'last_30_days', label: 'Last 30 days' },
  { key: 'last_90_days', label: 'Last 90 days' },
  { key: 'this_week', label: 'This week' },
  { key: 'last_week', label: 'Last week' },
  { key: 'this_month', label: 'This month' },
  { key: 'last_month', label: 'Last month' },
  { key: 'this_quarter', label: 'This quarter' },
  { key: 'last_quarter', label: 'Last quarter' },
  { key: 'this_year', label: 'This year' },
  { key: 'last_year', label: 'Last year' },
] as const;

export type DateRangePresetKey = (typeof DATE_RANGE_PRESETS)[number]['key'];

export const COMPARISON_OPTIONS = [
  { key: 'previous_period', label: 'Previous period' },
  { key: 'previous_month', label: 'Previous month' },
  { key: 'previous_year', label: 'Previous year' },
  { key: 'none', label: 'No comparison' },
] as const;

interface CalendarDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

function getCalendarDateInTimezone(date: Date, timeZone: string): CalendarDate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = Number(parts.find((p) => p.type === 'year')?.value ?? 0);
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
  return { year, month, day };
}

function formatYmd(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function addDays(c: CalendarDate, delta: number): CalendarDate {
  const utc = new Date(Date.UTC(c.year, c.month - 1, c.day + delta));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** ISO weekday: Monday = 0, Tuesday = 1, ..., Sunday = 6 */
function isoWeekdayIndex(c: CalendarDate): number {
  const dow = new Date(Date.UTC(c.year, c.month - 1, c.day)).getUTCDay();
  return (dow + 6) % 7;
}

/**
 * Resolves inclusive YYYY-MM-DD calendar boundaries in the given timezone
 * (defaults to Asia/Karachi). Pure calendar math avoids UTC day-shift bugs
 * across month ends, leap days, quarters, and year rollovers.
 */
export function resolveDateRange(
  preset: DateRangePresetKey,
  referenceDate: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
): {
  startDate: string;
  endDate: string;
} {
  const today = getCalendarDateInTimezone(referenceDate, timeZone);

  let start: CalendarDate = today;
  let end: CalendarDate = today;

  switch (preset) {
    case 'today':
      start = today;
      end = today;
      break;
    case 'yesterday':
      start = addDays(today, -1);
      end = addDays(today, -1);
      break;
    case 'last_7_days':
      start = addDays(today, -6);
      end = today;
      break;
    case 'last_14_days':
      start = addDays(today, -13);
      end = today;
      break;
    case 'last_30_days':
      start = addDays(today, -29);
      end = today;
      break;
    case 'last_90_days':
      start = addDays(today, -89);
      end = today;
      break;
    case 'this_week': {
      const dow = isoWeekdayIndex(today);
      start = addDays(today, -dow);
      end = today;
      break;
    }
    case 'last_week': {
      const dow = isoWeekdayIndex(today);
      start = addDays(today, -dow - 7);
      end = addDays(today, -dow - 1);
      break;
    }
    case 'this_month':
      start = { year: today.year, month: today.month, day: 1 };
      end = today;
      break;
    case 'last_month': {
      const prevYear = today.month === 1 ? today.year - 1 : today.year;
      const prevMonth = today.month === 1 ? 12 : today.month - 1;
      start = { year: prevYear, month: prevMonth, day: 1 };
      end = { year: prevYear, month: prevMonth, day: daysInMonth(prevYear, prevMonth) };
      break;
    }
    case 'this_quarter': {
      const qStartMonth = Math.floor((today.month - 1) / 3) * 3 + 1;
      start = { year: today.year, month: qStartMonth, day: 1 };
      end = today;
      break;
    }
    case 'last_quarter': {
      const curQStart = Math.floor((today.month - 1) / 3) * 3 + 1;
      const prevQYear = curQStart === 1 ? today.year - 1 : today.year;
      const prevQStart = curQStart === 1 ? 10 : curQStart - 3;
      const prevQEndMonth = prevQStart + 2;
      start = { year: prevQYear, month: prevQStart, day: 1 };
      end = { year: prevQYear, month: prevQEndMonth, day: daysInMonth(prevQYear, prevQEndMonth) };
      break;
    }
    case 'this_year':
      start = { year: today.year, month: 1, day: 1 };
      end = today;
      break;
    case 'last_year':
      start = { year: today.year - 1, month: 1, day: 1 };
      end = { year: today.year - 1, month: 12, day: 31 };
      break;
    default:
      start = addDays(today, -29);
      end = today;
  }

  return {
    startDate: formatYmd(start.year, start.month, start.day),
    endDate: formatYmd(end.year, end.month, end.day),
  };
}
