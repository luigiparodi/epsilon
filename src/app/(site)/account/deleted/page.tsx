import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { buttonStyles } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Cuenta eliminada',
  robots: { index: false, follow: false },
};

export default function AccountDeletedPage() {
  return (
    <main id="main">
      <Container className="max-w-md">
        <section className="pt-20 pb-16 sm:pt-24">
          <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
          <p className="text-xs tracking-[0.25em] text-accent uppercase">Cuenta</p>
          <h1 className="mt-4 text-4xl tracking-tight">Tu cuenta se eliminó</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Borramos tus datos personales y cerramos todas tus sesiones. Tus comentarios quedaron
            anonimizados para no romper las conversaciones.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Si quieres volver, puedes crear una cuenta nueva con el mismo correo. Empezará sin
            historial.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className={buttonStyles({ variant: 'primary' })}>
              Volver a la portada
            </Link>
            <Link href="/register" className={buttonStyles({ variant: 'secondary' })}>
              Crear una cuenta nueva
            </Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
