import { describe, expect, it } from 'vitest';
import { utcToZonedInputValue, zonedDateTimeToUtc } from '@/lib/timezone';

describe('conversión de fecha y hora del sitio', () => {
  it('interpreta la hora de pared en la zona indicada', () => {
    expect(
      zonedDateTimeToUtc('2026-12-05T10:00', 'America/Argentina/Buenos_Aires')?.toISOString(),
    ).toBe('2026-12-05T13:00:00.000Z');
  });

  it('respeta el horario de verano de la zona', () => {
    expect(
      zonedDateTimeToUtc('2026-07-01T12:00', 'America/New_York')?.toISOString(),
    ).toBe('2026-07-01T16:00:00.000Z');
    expect(
      zonedDateTimeToUtc('2026-01-15T12:00', 'America/New_York')?.toISOString(),
    ).toBe('2026-01-15T17:00:00.000Z');
  });

  it('formatea un instante UTC en la zona del sitio', () => {
    expect(
      utcToZonedInputValue(
        new Date('2026-12-05T13:00:00.000Z'),
        'America/Argentina/Buenos_Aires',
      ),
    ).toBe('2026-12-05T10:00');
    expect(utcToZonedInputValue(new Date('2026-12-05T13:00:00.000Z'), 'UTC')).toBe(
      '2026-12-05T13:00',
    );
  });

  it('rechaza fechas inexistentes y formatos inválidos', () => {
    expect(zonedDateTimeToUtc('2026-02-30T10:00', 'UTC')).toBeNull();
    expect(zonedDateTimeToUtc('2026-03-08T02:30', 'America/New_York')).toBeNull();
    expect(zonedDateTimeToUtc('05/12/2026 10:00', 'UTC')).toBeNull();
    expect(zonedDateTimeToUtc('2026-12-05', 'UTC')).toBeNull();
  });
});
