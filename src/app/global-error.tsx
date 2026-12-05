'use client';

import { useEffect } from 'react';

const styles = {
  body: {
    margin: 0,
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2rem',
    background: '#f5f5f7',
    color: '#1d1d1f',
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  },
  main: {
    width: '100%',
    maxWidth: '42rem',
    padding: '4rem 2rem',
    background: '#ffffff',
    border: '1px solid #d2d2d7',
    borderRadius: '1.25rem',
  },
  eyebrow: {
    margin: 0,
    color: '#b42318',
    fontSize: '0.75rem',
    letterSpacing: '0.25em',
    textTransform: 'uppercase' as const,
  },
  title: {
    margin: '1rem 0 0',
    fontSize: '2.25rem',
    lineHeight: 1.15,
    letterSpacing: '-0.03em',
  },
  copy: {
    margin: '1.25rem 0 0',
    maxWidth: '32rem',
    color: '#6e6e73',
    fontSize: '1.125rem',
    lineHeight: 1.6,
  },
  reference: {
    margin: '1rem 0 0',
    color: '#6e6e73',
    fontSize: '0.75rem',
    letterSpacing: '0.15em',
    textTransform: 'uppercase' as const,
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    alignItems: 'center',
    gap: '0.75rem',
    marginTop: '2rem',
  },
  button: {
    padding: '0.7rem 1.25rem',
    border: '1px solid #0066cc',
    borderRadius: '999px',
    background: '#0066cc',
    color: '#ffffff',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  link: {
    padding: '0.7rem 1.25rem',
    border: '1px solid #d2d2d7',
    borderRadius: '999px',
    color: '#1d1d1f',
    fontSize: '0.9rem',
    fontWeight: 500,
    textDecoration: 'none',
  },
};

/**
 * Última frontera de error: reemplaza al layout raíz, así que incluye su propio
 * `html`, `body` y estilos en línea. Nunca muestra el mensaje técnico ni la
 * traza; solo una explicación y la referencia interna de Next cuando existe.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Error no controlado en la aplicación.', error);
  }, [error]);

  return (
    <html lang="es">
      <body style={styles.body}>
        <main id="main" style={styles.main}>
          <p style={styles.eyebrow}>Error</p>
          <h1 style={styles.title}>Algo salió mal</h1>
          <p style={styles.copy}>
            No pudimos cargar la aplicación. Puedes intentarlo de nuevo o volver a la portada
            mientras lo revisamos.
          </p>
          {error.digest ? (
            <p style={styles.reference}>Referencia: {error.digest}</p>
          ) : null}
          <div style={styles.actions}>
            <button type="button" onClick={reset} style={styles.button}>
              Intentar de nuevo
            </button>
            {/* Recarga completa intencional: la última frontera no depende del router. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={styles.link}>
              Volver a la portada
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
