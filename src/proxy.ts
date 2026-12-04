import { NextResponse, type NextRequest } from 'next/server';
import { REQUEST_ID_HEADER, createRequestId, normalizeRequestId } from '@/lib/request-id';

/**
 * Asigna un identificador a cada petición, lo devuelve en la respuesta y lo
 * reenvía a los componentes y rutas del servidor para que logs y errores
 * puedan correlacionarse. No hace comprobaciones de sesión: la autorización
 * vive en el servidor.
 */
export function proxy(request: NextRequest): NextResponse {
  const requestId =
    normalizeRequestId(request.headers.get(REQUEST_ID_HEADER)) ?? createRequestId();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(REQUEST_ID_HEADER, requestId);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(REQUEST_ID_HEADER, requestId);

  return response;
}

export const config = {
  matcher: '/((?!_next/static|_next/image|favicon.ico).*)',
};
