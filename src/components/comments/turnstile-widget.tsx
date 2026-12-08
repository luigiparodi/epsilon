'use client';

import { useEffect, useRef, useState } from 'react';

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: 'light' | 'dark' | 'auto';
      callback?: (token: string) => void;
      'error-callback'?: () => void;
      'expired-callback'?: () => void;
    },
  ) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_ID = 'cf-turnstile-script';
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

function loadScript(onReady: () => void): () => void {
  const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;

  if (existing) {
    if (window.turnstile) {
      onReady();
      return () => undefined;
    }

    existing.addEventListener('load', onReady, { once: true });
    return () => existing.removeEventListener('load', onReady);
  }

  const script = document.createElement('script');
  script.id = SCRIPT_ID;
  script.src = SCRIPT_SRC;
  script.async = true;
  script.defer = true;
  script.addEventListener('load', onReady, { once: true });
  document.head.append(script);

  return () => script.removeEventListener('load', onReady);
}

/**
 * Widget opcional. Solo se monta cuando el servidor pasa una clave pública, de
 * modo que desarrollo y pruebas no cargan un script externo.
 */
export function TurnstileWidget({ siteKey }: { siteKey: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<string | null>(null);
  const [token, setToken] = useState('');

  useEffect(() => {
    let cancelled = false;

    const stop = loadScript(() => {
      if (cancelled || !containerRef.current || !window.turnstile) {
        return;
      }

      widgetRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'light',
        callback: setToken,
        'error-callback': () => setToken(''),
        'expired-callback': () => setToken(''),
      });
    });

    return () => {
      cancelled = true;
      stop();

      if (widgetRef.current && window.turnstile) {
        window.turnstile.remove(widgetRef.current);
        widgetRef.current = null;
      }
    };
  }, [siteKey]);

  return (
    <>
      <div ref={containerRef} />
      <input type="hidden" name="cf-turnstile-response" value={token} />
    </>
  );
}
