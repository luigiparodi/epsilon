import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { readSessionToken } from '@/modules/auth/cookie';
import { findSessionByToken } from '@/modules/auth/session';

export const dynamic = 'force-dynamic';

/** Identidad mínima para el encabezado; nunca expone el correo. */
export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  const token = await readSessionToken();

  if (!token) {
    return NextResponse.json({ user: null }, { headers });
  }

  try {
    const session = await findSessionByToken(await getDb(), token);

    if (!session) {
      return NextResponse.json({ user: null }, { headers });
    }

    return NextResponse.json(
      {
        user: {
          displayName: session.account.displayName,
          role: session.account.role,
        },
      },
      { headers },
    );
  } catch (error) {
    console.error('No se pudo resolver la sesión para el encabezado.', error);
    return NextResponse.json({ user: null }, { headers });
  }
}
