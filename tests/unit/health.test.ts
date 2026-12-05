import type { Db } from 'mongodb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import packageJson from '../../package.json';
import { getBuildInfo, getCommitSha } from '@/lib/build-info';
import { checkDatabase } from '@/lib/health';

vi.mock('@/db/client', () => ({ getClientDb: vi.fn() }));
vi.mock('@/lib/logger', () => ({ log: vi.fn() }));

import { GET } from '@/app/api/health/route';
import { getClientDb } from '@/db/client';
import { log } from '@/lib/logger';

const getDbMock = vi.mocked(getClientDb);
const logMock = vi.mocked(log);

function databaseWith(command: (...args: unknown[]) => Promise<unknown>): Db {
  return { command } as unknown as Db;
}

describe('checkDatabase', () => {
  it('devuelve true cuando la conexión y el ping responden', async () => {
    const command = vi.fn().mockResolvedValue({ ok: 1 });

    await expect(checkDatabase(async () => databaseWith(command))).resolves.toBe(true);
    expect(command).toHaveBeenCalledWith({ ping: 1 }, { timeoutMS: 2_000 });
  });

  it('devuelve false cuando la conexión falla', async () => {
    await expect(
      checkDatabase(async () => {
        throw new Error('sin conexión');
      }),
    ).resolves.toBe(false);
  });

  it('devuelve false cuando el ping falla', async () => {
    const command = vi.fn().mockRejectedValue(new Error('ping fallido'));

    await expect(checkDatabase(async () => databaseWith(command))).resolves.toBe(false);
  });

  it('devuelve false cuando la conexión no responde a tiempo', async () => {
    await expect(checkDatabase(() => new Promise(() => {}), 10)).resolves.toBe(false);
  });

  it('devuelve false cuando el ping no responde a tiempo', async () => {
    const command = () => new Promise<never>(() => {});

    await expect(checkDatabase(async () => databaseWith(command), 10)).resolves.toBe(false);
  });
});

describe('getBuildInfo', () => {
  it('usa la versión de package.json y un commit desconocido por defecto', () => {
    expect(getBuildInfo({})).toEqual({
      version: packageJson.version,
      commit: 'desconocido',
    });
  });

  it('prioriza APP_VERSION y recorta espacios', () => {
    expect(getBuildInfo({ APP_VERSION: ' 2026.12.1 ' }).version).toBe('2026.12.1');
  });

  it('toma el commit de SENTRY_RELEASE, Vercel o GitHub', () => {
    expect(getCommitSha({ SENTRY_RELEASE: 'release', GITHUB_SHA: 'github' })).toBe('release');
    expect(getCommitSha({ VERCEL_GIT_COMMIT_SHA: 'vercel', GITHUB_SHA: 'github' })).toBe('vercel');
    expect(getCommitSha({ GITHUB_SHA: 'github' })).toBe('github');
    expect(getCommitSha({})).toBeUndefined();
  });
});

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('responde 200 con versión y commit cuando Atlas está disponible', async () => {
    getDbMock.mockResolvedValue(
      databaseWith(vi.fn().mockResolvedValue({ ok: 1 })),
    );

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body).toMatchObject({
      status: 'ok',
      database: 'up',
      version: packageJson.version,
      commit: expect.any(String),
    });
    expect(body.durationMs).toBeGreaterThanOrEqual(0);
    expect(logMock).not.toHaveBeenCalled();
  });

  it('responde 503 sin detalles cuando la base no está disponible', async () => {
    getDbMock.mockRejectedValue(new Error('mongodb://usuario:secreto@host'));

    const response = await GET();
    const body = await response.json();
    const serialized = JSON.stringify(body);

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ status: 'unavailable', database: 'down' });
    expect(serialized).not.toContain('secreto');
    expect(serialized).not.toContain('mongodb://');
    expect(logMock).toHaveBeenCalledWith('error', 'health.database_unavailable', {
      version: packageJson.version,
      commit: expect.any(String),
    });
  });
});
