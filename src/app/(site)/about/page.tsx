import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { SITE_AUTHOR, SITE_DESCRIPTION } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Sobre Epsilon',
  description:
    'Qué es Epsilon, quién lo escribe y cómo está construido este cuaderno sobre ingeniería de software y producto.',
  alternates: { canonical: '/about' },
  openGraph: {
    type: 'website',
    url: '/about',
    title: 'Sobre Epsilon',
    description: SITE_DESCRIPTION,
  },
};

const PRINCIPLES = [
  {
    title: 'Contenido estructurado',
    body: 'Las notas se guardan como bloques JSON, no como HTML. El formato sobrevive al editor y al rediseño.',
  },
  {
    title: 'Next.js y MongoDB Atlas',
    body: 'App Router, renderizado en el servidor y los datos en Atlas. Sin capas de más.',
  },
  {
    title: 'Lectura ligera',
    body: 'El sitio público no carga el editor ni JavaScript de lectura. Los bloques se convierten en HTML en el servidor.',
  },
  {
    title: 'Cuidado editorial',
    body: 'Tipografía, contraste, accesibilidad y rendimiento se tratan como parte del contenido, no como un extra.',
  },
] as const;

const TOPICS = [
  {
    title: 'Artículos',
    body: 'Ideas, aprendizajes y decisiones que se pueden contar sin perderse en el detalle.',
  },
  {
    title: 'Análisis',
    body: 'Una capa más profunda sobre arquitectura, datos y las consecuencias de elegir un camino.',
  },
  {
    title: 'Casos de estudio',
    body: 'Qué se construyó, qué se descartó y qué se aprendió en el proceso.',
  },
] as const;

export default function AboutPage() {
  return (
    <main id="main">
      <Container className="max-w-4xl">
        <header className="pt-16 pb-14 sm:pt-24 sm:pb-20">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            Sobre Epsilon
          </p>
          <h1 className="mt-4 max-w-3xl text-display text-balance">
            Un cuaderno sobre cómo se construyen las cosas.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
            Epsilon es el blog personal de {SITE_AUTHOR}. Un lugar para pensar en voz alta sobre
            ingeniería de software, producto y las decisiones que sostienen ambos.
          </p>
        </header>

        <section className="grid gap-8 border-t border-line py-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
              Quién escribe
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              {SITE_AUTHOR}
            </h2>
          </div>
          <div className="flex flex-col gap-5 text-[1.0625rem] leading-8 text-ink-soft">
            <p>
              Soy {SITE_AUTHOR}. Escribo sobre ingeniería de software, producto y las decisiones
              que conectan ambas cosas: lo que se construye, por qué se construye así y qué se
              aprende cuando el plan cambia.
            </p>
            <p>
              Epsilon nació como un lugar para guardar ese trabajo. No es un feed de noticias ni
              una colección de recetas: es un archivo de notas que intentan explicar el criterio
              detrás de las decisiones.
            </p>
            <p>
              Escribo desde el trabajo, con lo que funcionó, lo que no y lo que volvería a hacer
              distinto. Sin humo y sin atajos que después se pagan caros.
            </p>
          </div>
        </section>

        <section className="border-t border-line py-14">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            El proyecto
          </p>
          <h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
            Qué es Epsilon
          </h2>
          <div className="mt-6 flex max-w-2xl flex-col gap-5 text-[1.0625rem] leading-8 text-ink-soft">
            <p>
              Epsilon es un blog editorial sobre el oficio de construir software. Reúne notas de
              arquitectura, detalles de implementación, producto y las decisiones menos visibles
              que terminan definiendo un sistema.
            </p>
            <p>
              La idea es simple: escribir lo suficiente para que otra persona pueda entender el
              problema y el criterio, no solo el resultado. Cada entrada intenta dejar una idea
              útil, aunque el contexto cambie.
            </p>
          </div>
        </section>

        <section className="border-t border-line py-14">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            Detrás
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Cómo está hecho
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {PRINCIPLES.map((principle) => (
              <article
                key={principle.title}
                className="rounded-card bg-surface-raised p-6 shadow-card ring-1 ring-black/[0.04]"
              >
                <h3 className="text-lg font-semibold tracking-[-0.02em]">{principle.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{principle.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-line py-14">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            El archivo
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Qué vas a encontrar
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-3">
            {TOPICS.map((topic) => (
              <li key={topic.title} className="rounded-card bg-surface-raised p-6 shadow-card ring-1 ring-black/[0.04]">
                <h3 className="text-lg font-semibold tracking-[-0.02em]">{topic.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{topic.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="pb-20">
          <div className="rounded-panel bg-ink px-7 py-12 text-white sm:px-12 sm:py-14">
            <h2 className="max-w-2xl text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
              La mejor forma de conocer Epsilon es leerlo.
            </h2>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/70 sm:text-base">
              Empieza por la última nota o recorre el archivo completo.
            </p>
            <Link
              href="/blog"
              className="mt-7 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-ink transition-colors hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink focus-visible:outline-none"
            >
              Explorar escritos
              <span aria-hidden>→</span>
            </Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
