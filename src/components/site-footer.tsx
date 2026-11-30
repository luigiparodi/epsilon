import { Container } from '@/components/container';

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 border-t border-line py-8">
      <Container className="flex flex-col gap-2 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>© {year} Epsilon</p>
        <p className="font-mono text-xs tracking-wide">Next.js · TypeScript · MongoDB</p>
      </Container>
    </footer>
  );
}
