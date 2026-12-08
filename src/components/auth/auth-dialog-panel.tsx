'use client';

import { useRouter } from 'next/navigation';
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cx } from '@/lib/cx';
import { SESSION_CHANGED_EVENT } from '@/lib/session-events';
import {
  loginFromDialog,
  registerFromDialog,
  type RegisterState,
} from '@/modules/auth/form-actions';
import { MIN_PASSWORD_LENGTH } from '@/modules/auth/policy';
import type { AuthMode } from './auth-dialog';

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p id={id} className="text-[12px] text-danger">
      {message}
    </p>
  );
}

function LoginFields({ onAuthenticated }: { onAuthenticated: (redirectTo?: string) => void }) {
  const [state, action, pending] = useActionState(loginFromDialog, undefined);
  const [email, setEmail] = useState('');

  useEffect(() => {
    if (state?.redirectTo) {
      onAuthenticated(state.redirectTo);
    } else if (state?.authenticated) {
      onAuthenticated();
    }
  }, [state?.redirectTo, state?.authenticated, onAuthenticated]);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state?.error ? <Alert>{state.error}</Alert> : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="auth-login-email" className="text-[13px] font-medium text-ink-soft">
          Correo
        </label>
        <Input
          id="auth-login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          data-autofocus
          variant="glass"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={state?.fieldErrors?.email ? true : undefined}
          aria-describedby={state?.fieldErrors?.email ? 'auth-login-email-error' : undefined}
        />
        <FieldError id="auth-login-email-error" message={state?.fieldErrors?.email} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="auth-login-password"
          className="text-[13px] font-medium text-ink-soft"
        >
          Contraseña
        </label>
        <Input
          id="auth-login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          variant="glass"
          aria-invalid={state?.fieldErrors?.password ? true : undefined}
          aria-describedby={
            state?.fieldErrors?.password ? 'auth-login-password-error' : undefined
          }
        />
        <FieldError id="auth-login-password-error" message={state?.fieldErrors?.password} />
      </div>

      <Button type="submit" size="lg" disabled={pending} className="mt-1 w-full">
        {pending ? 'Entrando…' : 'Entrar'}
      </Button>
    </form>
  );
}

function RegisterFields({
  onCreated,
}: {
  onCreated: (displayName: string, verificationDelivered: boolean) => void;
}) {
  const [state, action, pending] = useActionState(registerFromDialog, undefined);
  // React reinicia los campos al terminar la acción; estos dos se controlan
  // para que un error de validación no borre lo que la persona escribió.
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');

  useEffect(() => {
    if (state?.created) {
      onCreated(state.displayName ?? '', state.verificationDelivered === true);
    }
  }, [
    state?.created,
    state?.displayName,
    state?.verificationDelivered,
    onCreated,
  ]);

  const invalid = (field: keyof NonNullable<RegisterState['fieldErrors']>) =>
    state?.fieldErrors?.[field] ? true : undefined;

  const describedBy = (field: keyof NonNullable<RegisterState['fieldErrors']>) =>
    state?.fieldErrors?.[field] ? `auth-register-${field}-error` : undefined;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state?.error ? <Alert>{state.error}</Alert> : null}

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="auth-register-name"
          className="text-[13px] font-medium text-ink-soft"
        >
          Nombre
        </label>
        <Input
          id="auth-register-name"
          name="displayName"
          type="text"
          autoComplete="name"
          required
          data-autofocus
          variant="glass"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          aria-invalid={invalid('displayName')}
          aria-describedby={describedBy('displayName')}
        />
        <FieldError
          id="auth-register-displayName-error"
          message={state?.fieldErrors?.displayName}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="auth-register-email"
          className="text-[13px] font-medium text-ink-soft"
        >
          Correo
        </label>
        <Input
          id="auth-register-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          variant="glass"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={invalid('email')}
          aria-describedby={describedBy('email')}
        />
        <p className="text-[12px] text-muted">Sin dominios temporales ni de prueba.</p>
        <FieldError id="auth-register-email-error" message={state?.fieldErrors?.email} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="auth-register-password"
          className="text-[13px] font-medium text-ink-soft"
        >
          Contraseña
        </label>
        <Input
          id="auth-register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          variant="glass"
          aria-invalid={invalid('password')}
          aria-describedby={describedBy('password')}
        />
        <p className="text-[12px] text-muted">Mínimo {MIN_PASSWORD_LENGTH} caracteres.</p>
        <FieldError id="auth-register-password-error" message={state?.fieldErrors?.password} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="auth-register-confirm"
          className="text-[13px] font-medium text-ink-soft"
        >
          Repetir contraseña
        </label>
        <Input
          id="auth-register-confirm"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          variant="glass"
          aria-invalid={invalid('confirmPassword')}
          aria-describedby={describedBy('confirmPassword')}
        />
        <FieldError
          id="auth-register-confirmPassword-error"
          message={state?.fieldErrors?.confirmPassword}
        />
      </div>

      <Button type="submit" size="lg" disabled={pending} className="mt-1 w-full">
        {pending ? 'Creando cuenta…' : 'Crear cuenta'}
      </Button>
    </form>
  );
}

export interface AuthDialogPanelProps {
  open: boolean;
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onClose: () => void;
}

export function AuthDialogPanel({
  open,
  mode,
  onModeChange,
  onClose,
}: AuthDialogPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [created, setCreated] = useState<{
    name: string;
    verificationDelivered: boolean;
  } | null>(null);

  const handleClose = useCallback(() => {
    setCreated(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }

      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, mode, created]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const handleAuthenticated = useCallback(
    (redirectTo?: string) => {
      handleClose();
      window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));

      if (!redirectTo || redirectTo === window.location.pathname) {
        router.refresh();
      } else {
        router.push(redirectTo);
      }
    },
    [handleClose, router],
  );

  const handleCreated = useCallback(
    (displayName: string, verificationDelivered: boolean) => {
      setCreated({ name: displayName, verificationDelivered });
      window.dispatchEvent(new Event(SESSION_CHANGED_EVENT));
      router.refresh();
    },
    [router],
  );

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      event.currentTarget.close();
    }
  }

  const title = created
    ? 'Cuenta creada'
    : mode === 'login'
      ? 'Entrar a Epsilon'
      : 'Crear cuenta';

  return (
    <dialog
      ref={dialogRef}
      className="auth-dialog"
      aria-labelledby="auth-dialog-title"
      aria-describedby="auth-dialog-description"
      onClick={handleBackdropClick}
      onClose={handleClose}
    >
      {open ? (
        <div className="auth-dialog-panel">
          <div className="relative z-10 p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[17px] font-semibold tracking-[-0.02em]">
                Epsilon<span className="text-accent">.</span>
              </span>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Cerrar"
                className="grid size-9 place-items-center rounded-full bg-black/[0.05] text-ink-soft transition-colors hover:bg-black/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="none">
                  <path
                    d="m5 5 10 10M15 5 5 15"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            {created === null ? (
              <>
                <div
                  role="group"
                  aria-label="Tipo de acceso"
                  className="mt-6 grid grid-cols-2 gap-1 rounded-full bg-black/[0.045] p-1"
                >
                  {(
                    [
                      ['login', 'Entrar'],
                      ['register', 'Crear cuenta'],
                    ] as const
                  ).map(([value, label]) => {
                    const active = mode === value;

                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onModeChange(value)}
                        className={cx(
                          'rounded-full px-4 py-2 text-[13px] font-medium transition-[background-color,color,box-shadow]',
                          active
                            ? 'bg-white/90 text-ink shadow-[0_1px_4px_rgb(0_0_0/0.12)]'
                            : 'text-muted hover:text-ink',
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6">
                  <h2
                    id="auth-dialog-title"
                    className="text-[28px] leading-tight font-semibold tracking-[-0.03em]"
                  >
                    {title}
                  </h2>
                  <p
                    id="auth-dialog-description"
                    className="mt-2 text-[14px] leading-relaxed text-muted"
                  >
                    {mode === 'login'
                      ? 'Usa tu cuenta para comentar. El autor también entra al panel desde aquí.'
                      : 'Una cuenta para comentar y responder. Te pediremos verificar el correo antes de publicar.'}
                  </p>
                </div>

                <div className="mt-6">
                  {mode === 'login' ? (
                    <LoginFields onAuthenticated={handleAuthenticated} />
                  ) : (
                    <RegisterFields onCreated={handleCreated} />
                  )}
                </div>
              </>
            ) : (
              <div className="pt-8 pb-2 text-center">
                <span className="mx-auto grid size-14 place-items-center rounded-full bg-success-soft text-success">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7" fill="none">
                    <path
                      d="m5 12.5 4.2 4.2L19 7"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <h2
                  id="auth-dialog-title"
                  className="mt-5 text-[28px] leading-tight font-semibold tracking-[-0.03em]"
                >
                  Cuenta creada
                </h2>
                <p
                  id="auth-dialog-description"
                  className="mx-auto mt-2 max-w-xs text-[14px] leading-relaxed text-muted"
                >
                  Bienvenido{created.name ? `, ${created.name}` : ''}. Tu sesión ya está abierta.
                  {created.verificationDelivered
                    ? ' Te enviamos un enlace para verificar tu correo; cuando lo confirmes podrás comentar.'
                    : ' Verifica tu correo desde tu cuenta para poder comentar.'}
                </p>
                <Button
                  type="button"
                  size="lg"
                  data-autofocus
                  className="mt-7 w-full"
                  onClick={handleClose}
                >
                  Continuar
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
