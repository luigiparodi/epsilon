import { describe, expect, it } from 'vitest';
import { shouldRetry } from '../../scripts/lighthouse-budget.mjs';

function tbt(actual: number) {
  return { auditId: 'total-blocking-time', actual };
}

describe('presupuesto de TBT en CI', () => {
  it('no reintenta si no hay fallos', () => {
    expect(shouldRetry(null)).toBe(false);
    expect(shouldRetry([])).toBe(false);
  });

  it('reintenta un exceso pequeño y aislado de TBT', () => {
    expect(shouldRetry([tbt(207), tbt(218)])).toBe(true);
    expect(shouldRetry([tbt(250)])).toBe(true);
  });

  it('no reintenta un exceso claro de TBT', () => {
    expect(shouldRetry([tbt(251)])).toBe(false);
    expect(shouldRetry([tbt(400)])).toBe(false);
  });

  it('no reintenta otros presupuestos ni mezclas', () => {
    expect(shouldRetry([{ auditId: 'largest-contentful-paint', actual: 2400 }])).toBe(false);
    expect(
      shouldRetry([tbt(210), { auditId: 'cumulative-layout-shift', actual: 0.2 }]),
    ).toBe(false);
  });

  it('respeta un techo distinto', () => {
    expect(shouldRetry([tbt(260)], 300)).toBe(true);
  });
});
