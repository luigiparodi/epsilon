/**
 * Conversión entre una hora de pared en una zona IANA y un instante UTC.
 * Se usa para programar publicaciones sin depender de la zona del navegador.
 */

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const INPUT_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

function partsInTimeZone(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? '0');

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

function offsetAt(date: Date, timeZone: string): number {
  const parts = partsInTimeZone(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );

  return asUtc - Math.floor(date.getTime() / 1_000) * 1_000;
}

/** Formatea un instante como `YYYY-MM-DDTHH:mm` en la zona indicada. */
export function utcToZonedInputValue(date: Date, timeZone: string): string {
  const parts = partsInTimeZone(date, timeZone);
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

/**
 * Interpreta `YYYY-MM-DDTHH:mm` como hora de pared en `timeZone` y devuelve el
 * instante UTC. Devuelve `null` si la fecha no existe (por ejemplo, un 30 de
 * febrero o una hora saltada por el cambio de horario).
 */
export function zonedDateTimeToUtc(input: string, timeZone: string): Date | null {
  const match = INPUT_PATTERN.exec(input.trim());

  if (!match) {
    return null;
  }

  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  const wallClock = Date.UTC(year, month - 1, day, hour, minute, 0);
  const firstOffset = offsetAt(new Date(wallClock), timeZone);
  let result = new Date(wallClock - firstOffset);
  const secondOffset = offsetAt(result, timeZone);

  if (secondOffset !== firstOffset) {
    result = new Date(wallClock - secondOffset);
  }

  // Rechaza fechas normalizadas por JavaScript y horas inexistentes por DST.
  return utcToZonedInputValue(result, timeZone) === input.trim() ? result : null;
}
