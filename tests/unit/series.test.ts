import { describe, expect, it } from 'vitest';
import {
  MAX_SERIES_ORDER,
  MAX_SERIES_TITLE_LENGTH,
  parseSeries,
} from '@/modules/content/series';

describe('series', () => {
  it('trata la ausencia de serie como entrada sin serie', () => {
    expect(parseSeries(undefined)).toEqual({ ok: true });
    expect(parseSeries('')).toEqual({ ok: true });
  });

  it('deriva el slug del título al crear una serie', () => {
    expect(parseSeries(JSON.stringify({ title: 'Construir Epsilon', order: 2 }))).toEqual({
      ok: true,
      series: { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 2 },
    });
  });

  it('conserva el slug de una serie existente', () => {
    expect(
      parseSeries(
        JSON.stringify({ slug: 'construir-epsilon', title: 'Construir Epsilon', order: '3' }),
      ),
    ).toEqual({
      ok: true,
      series: { slug: 'construir-epsilon', title: 'Construir Epsilon', order: 3 },
    });
  });

  it('rechaza un orden cero, negativo o no entero', () => {
    expect(parseSeries(JSON.stringify({ title: 'Serie', order: 0 })).ok).toBe(false);
    expect(parseSeries(JSON.stringify({ title: 'Serie', order: -1 })).ok).toBe(false);
    expect(parseSeries(JSON.stringify({ title: 'Serie', order: 1.5 })).ok).toBe(false);
    expect(parseSeries(JSON.stringify({ title: 'Serie', order: MAX_SERIES_ORDER + 1 })).ok).toBe(
      false,
    );
  });

  it('rechaza un título vacío o demasiado largo', () => {
    expect(parseSeries(JSON.stringify({ title: '   ', order: 1 })).ok).toBe(false);
    expect(
      parseSeries(JSON.stringify({ title: 'a'.repeat(MAX_SERIES_TITLE_LENGTH + 1), order: 1 })).ok,
    ).toBe(false);
  });

  it('rechaza un título sin letras ni números', () => {
    expect(parseSeries(JSON.stringify({ title: '!!!', order: 1 })).ok).toBe(false);
  });

  it('rechaza un JSON inválido con un mensaje propio', () => {
    expect(parseSeries('{no es json')).toEqual({
      ok: false,
      message: 'No se pudieron leer los datos de la serie.',
    });
  });
});
