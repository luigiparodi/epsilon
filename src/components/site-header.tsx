import Link from 'next/link';
import { Container } from '@/components/container';
import { SessionNav } from '@/components/session-nav';

const NAV_LINKS = [
  { href: '/blog', label: 'Blogs' },
  { href: '/work', label: 'Trabajo' },
  { href: '/about', label: 'Misión' },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/80 backdrop-blur-xl">
      <Container className="flex h-14 items-center justify-between gap-6">
        <Link
          href="/"
          className="text-[17px] font-semibold tracking-[-0.02em] transition-colors hover:text-accent sm:text-[19px]"
        >
          Epsilon<span className="text-accent">.</span>
        </Link>

        <nav aria-label="Principal">
          <ul className="flex items-center gap-4 text-[12px] sm:gap-8 sm:text-[13px]">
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
