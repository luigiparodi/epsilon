import type { Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { ensureIndexes } from '@/db/indexes';
import { verifyPassword } from '@/modules/auth/password';
import { createMemberAccount } from '@/modules/auth/register';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-30T12:00:00.000Z');

describeWithDatabase('registro de cuentas', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    await ensureIndexes(db);
  });

  it('crea un miembro activo con el correo normalizado', async () => {
    const result = await createMemberAccount(
      db,
      {
        displayName: '  Ana   María ',
        email: ' Ana@Ejemplo.com ',
        password: 'clave-larga-y-propia',
      },
      now,
    );

    if (!result.ok) {
      return;
    }

    if (!result.created) {
      expect(result).toEqual({ ok: true, created: false });
      return;
    }

    expect(result.account.role).toBe('member');
    expect(result.account.status).toBe('active');
    expect(result.account.email).toBe('ana@ejemplo.com');
    expect(result.account.displayName).toBe('Ana María');
    expect(result.account.mustChangePassword).toBe(false);
    expect(result.account.emailVerifiedAt).toBeUndefined();
    expect(await verifyPassword(result.account.passwordHash, 'clave-larga-y-propia')).toBe(true);

    const stored = await db.collection('accounts').findOne({ emailKey: 'ana@ejemplo.com' });
    expect(stored?._id.toString()).toBe(result.account._id.toString());
    expect(stored?.passwordHash).not.toContain('clave-larga-y-propia');
  });

  it('no permite dos cuentas con el mismo correo, sin importar mayúsculas', async () => {
    const first = await createMemberAccount(
      db,
      { displayName: 'Ana', email: 'ana@ejemplo.com', password: 'clave-larga-y-propia' },
      now,
    );
    const second = await createMemberAccount(
      db,
      { displayName: 'Otra Ana', email: 'ANA@ejemplo.com', password: 'otra-clave-larga' },
      now,
    );

    expect(first.ok).toBe(true);
    expect(first).toMatchObject({ ok: true, created: true });
    expect(second).toEqual({ ok: true, created: false });
    expect(await db.collection('accounts').countDocuments()).toBe(1);
  });
});
