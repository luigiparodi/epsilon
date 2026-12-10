import { describe, expect, it } from 'vitest';
import {
  buildMonthBuckets,
  fillMonthSeries,
  monthKey,
} from '@/modules/metrics/dashboard-metrics';

describe('métricas del panel', () => {
  it('calcula la clave del mes en la zona horaria del sitio', () => {
    const instant = new Date('2026-01-01T03:00:00.000Z');

    expect(monthKey(instant, 'UTC')).toBe('2026-01');
    expect(monthKey(instant, 'America/Lima')).toBe('2025-12');
  });

  it('genera meses consecutivos y cruza el cambio de año', () => {
    const buckets = buildMonthBuckets(new Date('2026-02-15T12:00:00.000Z'), 'UTC', 12);

    expect(buckets).toHaveLength(12);
    expect(buckets[0]).toMatchObject({ key: '2025-03', label: 'mar 25' });
    expect(buckets[11]).toMatchObject({ key: '2026-02', label: 'feb 26' });
  });

  it('rellena con ceros los meses sin datos', () => {
    const buckets = buildMonthBuckets(new Date('2026-02-15T12:00:00.000Z'), 'UTC', 3);
    const series = fillMonthSeries(buckets, new Map([['2026-02', 4]]));

    expect(series).toEqual([
      { month: '2025-12', label: 'dic 25', value: 0 },
      { month: '2026-01', label: 'ene 26', value: 0 },
      { month: '2026-02', label: 'feb 26', value: 4 },
    ]);
  });

  it('garantiza al menos un mes en la ventana', () => {
    const buckets = buildMonthBuckets(new Date('2026-02-15T12:00:00.000Z'), 'UTC', 0);

    expect(buckets).toHaveLength(1);
    expect(buckets[0]?.key).toBe('2026-02');
  });
});
