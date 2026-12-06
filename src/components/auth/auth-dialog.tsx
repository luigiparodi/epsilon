'use client';

import dynamic from 'next/dynamic';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

export type AuthMode = 'login' | 'register';

interface AuthDialogContextValue {
  openDialog: (mode?: AuthMode) => void;
  preload: () => void;
}

const AuthDialogContext = createContext<AuthDialogContextValue | null>(null);

/**
 * El panel se descarga solo cuando alguien lo necesita: el presupuesto de JS
 * de primera carga del sitio público no debe pagar el formulario hasta que se
 * abra. Al pasar el puntero o enfocar el disparador se precarga el fragmento.
 */
const AuthDialogPanel = dynamic(
  () => import('./auth-dialog-panel').then((module) => module.AuthDialogPanel),
  { ssr: false },
);

export function AuthDialogProvider({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');

  const preload = useCallback(() => setMounted(true), []);

  const openDialog = useCallback((nextMode: AuthMode = 'login') => {
    setMode(nextMode);
    setMounted(true);
    setOpen(true);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  const value = useMemo(
    () => ({ openDialog, preload }),
    [openDialog, preload],
  );

  return (
    <AuthDialogContext.Provider value={value}>
      {children}
      {mounted ? (
        <AuthDialogPanel
          open={open}
          mode={mode}
          onModeChange={setMode}
          onClose={close}
        />
      ) : null}
    </AuthDialogContext.Provider>
  );
}

export function useAuthDialog(): AuthDialogContextValue {
  const context = useContext(AuthDialogContext);

  if (!context) {
    throw new Error('AuthDialogTrigger debe vivir dentro de AuthDialogProvider.');
  }

  return context;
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
  const { openDialog, preload } = useAuthDialog();

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className={className}
      onPointerEnter={(event) => {
        preload();
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        preload();
        onFocus?.(event);
      }}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) {
          openDialog(mode);
        }
      }}
      {...props}
    >
      {children}
    </button>
  );
}
