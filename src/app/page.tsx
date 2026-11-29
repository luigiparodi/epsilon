export default function HomePage() {
  return (
    <main
      id="main"
      className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-6 px-6 py-24"
    >
      <p className="text-muted text-sm font-medium tracking-[0.2em] uppercase">Epsilon</p>
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Base lista.</h1>
      <p className="text-muted max-w-prose text-lg leading-relaxed">
        El esqueleto de la plataforma está en pie: Next.js, TypeScript, Tailwind y validación de
        entorno. La primera entrada publicada llega con la fase de lectura.
      </p>
    </main>
  );
}
