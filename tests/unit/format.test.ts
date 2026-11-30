import { describe, expect, it } from 'vitest';
import { formatDate } from '@/lib/format';

describe('formatDate', () => {
  it('formatea en español abreviado y respeta la zona horaria', () => {
    const date = new Date('2026-11-30T23:30:00.000Z');

    expect(formatDate(date, 'UTC')).toBe('30 nov 2026');
    expect(formatDate(date, 'America/Argentina/Buenos_Aires')).toBe('30 nov 2026');
    expect(formatDate(date, 'Pacific/Kiritimati')).toBe('1 dic 2026');
  });
});
