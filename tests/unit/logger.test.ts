import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { log, logRequest } from '@/lib/logger';

describe('logger', () => {
  let logSpy: ReturnType<typeof vi.spyOn>;
  let warnSpy: ReturnType<typeof vi.spyOn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function firstLine(spy: ReturnType<typeof vi.spyOn>): Record<string, unknown> {
    return JSON.parse(String(spy.mock.calls[0]?.[0])) as Record<string, unknown>;
  }

  it('escribe una línea JSON con nivel, hora, mensaje y contexto', () => {
    log('info', 'evento', { route: '/blog', durationMs: 12 });

    const line = firstLine(logSpy);

    expect(line).toMatchObject({ level: 'info', message: 'evento', route: '/blog', durationMs: 12 });
    expect(typeof line.time).toBe('string');
    expect(Number.isNaN(Date.parse(String(line.time)))).toBe(false);
  });

  it('usa la salida correspondiente al nivel', () => {
    log('warn', 'aviso');
    log('error', 'fallo');

    expect(firstLine(warnSpy)).toMatchObject({ level: 'warn', message: 'aviso' });
    expect(firstLine(errorSpy)).toMatchObject({ level: 'error', message: 'fallo' });
    expect(logSpy).not.toHaveBeenCalled();
  });

  it('descarta campos sensibles antes de serializar', () => {
    log('info', 'evento', {
      route: '/admin',
      cookie: 'epsilon_session=secreto',
      authorization: 'Bearer secreto',
      password: 'secreto',
      token: 'secreto',
      mongodbUri: 'mongodb://secreto',
    });

    const line = firstLine(logSpy);

    expect(line).toEqual({
      level: 'info',
      time: expect.any(String),
      message: 'evento',
      route: '/admin',
    });
  });

  it('registra una petición con ruta, duración e identificador', () => {
    logRequest({
      requestId: 'peticion-12345678',
      method: 'GET',
      path: '/blog',
      durationMs: 42,
    });

    expect(firstLine(logSpy)).toMatchObject({
      level: 'info',
      message: 'request.completed',
      requestId: 'peticion-12345678',
      method: 'GET',
      path: '/blog',
      durationMs: 42,
    });
  });
});
