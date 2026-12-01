import { formatDateKey } from '../../core/models/vacation.model';

export interface CalendarWeekDay {
  readonly full: string;
  readonly short: string;
}

export const WEEK_DAYS: readonly CalendarWeekDay[] = [
  { full: 'Lun', short: 'L' },
  { full: 'Mar', short: 'M' },
  { full: 'Mié', short: 'X' },
  { full: 'Jue', short: 'J' },
  { full: 'Vie', short: 'V' },
  { full: 'Sáb', short: 'S' },
  { full: 'Dom', short: 'D' },
] as const;

export interface BaseCalendarDayCell {
  date: Date | null;
  dayNumber: number | null;
  dateKey: string | null;
  isToday: boolean;
  isPast: boolean;
  isWeekend: boolean;
  isHoliday: boolean;
}

const monthYearFormatter = new Intl.DateTimeFormat('es-ES', {
  month: 'long',
  year: 'numeric',
});

const shortMonthFormatter = new Intl.DateTimeFormat('es-ES', {
  month: 'short',
});

const fullDateFormatter = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const longDateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const weekdayFormatter = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
});

export function formatMonthTitle(date: Date): string {
  return monthYearFormatter.format(date);
}

export function formatShortMonthTitle(date: Date, year = date.getFullYear()): string {
  const shortMonth = shortMonthFormatter.format(date).replace('.', '');
  return `${shortMonth} ${year}`;
}

export function formatFullDateEs(date: Date): string {
  return fullDateFormatter.format(date);
}

export function formatDateLongEs(date: Date): string {
  return longDateFormatter.format(date);
}

export function formatWeekdayEs(date: Date): string {
  return weekdayFormatter.format(date);
}

export function buildMonthBaseCells(
  year: number,
  monthIndex: number,
  todayKey: string = formatDateKey(new Date())
): BaseCalendarDayCell[] {
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const offset = (firstDayOfMonth.getDay() + 6) % 7; // Lunes = 0 ... Domingo = 6
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const emptyCells: BaseCalendarDayCell[] = Array.from({ length: offset }, () => ({
    date: null,
    dayNumber: null,
    dateKey: null,
    isToday: false,
    isPast: false,
    isWeekend: false,
    isHoliday: false,
  }));

  const dayCells: BaseCalendarDayCell[] = Array.from({ length: daysInMonth }, (_, idx) => {
    const date = new Date(year, monthIndex, idx + 1);
    const dateKey = formatDateKey(date);
    const dow = date.getDay();

    return {
      date,
      dayNumber: idx + 1,
      dateKey,
      isToday: dateKey === todayKey,
      isPast: dateKey < todayKey,
      isWeekend: dow === 0 || dow === 6,
      isHoliday: false,
    };
  });

  return [...emptyCells, ...dayCells];
}
