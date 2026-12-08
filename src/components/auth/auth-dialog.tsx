'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';

export type AuthMode = 'login' | 'register';

const OPEN_EVENT = 'epsilon:auth-open';
const PRELOAD_EVENT = 'epsilon:auth-preload';

/**
 * El panel se descarga solo cuando alguien lo necesita: el presupuesto de JS
 * de primera carga del sitio público no debe pagar el formulario hasta que se
 * abra. Al pasar el puntero o enfocar el disparador se precarga el fragmento.
 */
const AuthDialogPanel = dynamic(
  () => import('./auth-dialog-panel').then((module) => module.AuthDialogPanel),
  { ssr: false },
);

function dispatch(name: string, mode?: AuthMode): void {
  window.dispatchEvent(new CustomEvent(name, { detail: mode }));
}

/**
 * Único dueño del diálogo. Se monta como hermano del contenido, no como
 * envoltorio: así el árbol de servidor de cada página no entra en la
 * hidratación del cliente y solo se hidratan los disparadores.
 */
export function AuthDialogHost() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');

  useEffect(() => {
    const handleOpen = (event: Event) => {
      const next = (event as CustomEvent<AuthMode | undefined>).detail;
      setMode(next ?? 'login');
      setMounted(true);
      setOpen(true);
    };
    const handlePreload = () => setMounted(true);

    window.addEventListener(OPEN_EVENT, handleOpen);
    window.addEventListener(PRELOAD_EVENT, handlePreload);

    return () => {
      window.removeEventListener(OPEN_EVENT, handleOpen);
      window.removeEventListener(PRELOAD_EVENT, handlePreload);
    };
  }, []);

  const close = useCallback(() => setOpen(false), []);

  if (!mounted) {
    return null;
  }

  return (
    <AuthDialogPanel
      open={open}
      mode={mode}
      onModeChange={setMode}
      onClose={close}
    />
  );
}

export function AuthDialogTrigger({
  mode = 'login',
  className,
  children,
  onPointerEnter,
  onFocus,
  onClick,
  ...props
}: ComponentProps<'button'> & { mode?: AuthMode }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className={className}
      onPointerEnter={(event) => {
        dispatch(PRELOAD_EVENT);
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        dispatch(PRELOAD_EVENT);
        onFocus?.(event);
      }}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) {
          dispatch(OPEN_EVENT, mode);
        }
      }}
      {...props}
    >
      {children}
    </button>
  );
}
