const MONTH_NAMES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const MONTH_NAMES_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function getDateKey(iso: string): string {
  return iso.slice(0, 10);
}

export function toDateInput(iso: string): string {
  return iso.slice(0, 10);
}

export function toTimeInput(iso: string): string {
  return iso.length >= 16 ? iso.slice(11, 16) : '00:00';
}

export function combineDateTime(date: string, time: string): string {
  const normalizedTime = time.length === 5 ? `${time}:00` : time;
  return `${date}T${normalizedTime}`;
}

export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-');
  const monthIndex = Number(month) - 1;
  const monthLabel = MONTH_NAMES[monthIndex] ?? month ?? '';
  return `${Number(day) || '?'} ${monthLabel} ${year ?? ''}`.trim();
}

export function formatMonthYear(year: number, monthZeroBased: number): string {
  return `${MONTH_NAMES_LONG[monthZeroBased] ?? ''} ${year}`.trim();
}

export function formatDateKeyShort(dateKey: string): string {
  const [, month, day] = dateKey.split('-');
  const monthIndex = Number(month) - 1;
  return `${Number(day) || '?'} ${MONTH_NAMES[monthIndex] ?? ''}`.trim();
}

export function localDateKey(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
