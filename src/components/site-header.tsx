import Link from 'next/link';
import { Container } from '@/components/container';
import { SessionNav } from '@/components/session-nav';

const NAV_LINKS = [
  { href: '/#escritos', label: 'Escritos' },
  { href: '/#sobre', label: 'Sobre' },
] as const;

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <Container className="flex h-16 items-center justify-between gap-6">
        <Link
          href="/"
          className="font-serif text-xl tracking-tight transition-colors hover:text-accent"
        >
          Epsilon<span className="text-accent">.</span>
        </Link>

        <nav aria-label="Principal">
          <ul className="flex items-center gap-4 text-sm sm:gap-7">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-muted transition-colors hover:text-ink"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <SessionNav />
          </ul>
        </nav>
      </Container>
    </header>
  );
}
