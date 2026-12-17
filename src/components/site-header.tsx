import Link from 'next/link';
import { Container } from '@/components/container';
import { SearchForm } from '@/components/search-form';
import { SessionNav } from '@/components/session-nav';

const NAV_LINKS = [
  { href: '/blog', label: 'Blogs' },
  { href: '/work', label: 'Trabajo' },
  { href: '/about', label: 'Misión' },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/80 backdrop-blur-xl">
      <Container className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3 sm:h-14 sm:flex-nowrap sm:py-0">
        <Link
          href="/"
          className="text-[17px] font-semibold tracking-[-0.02em] transition-colors hover:text-accent sm:text-[19px]"
        >
          Epsilon<span className="text-accent">.</span>
        </Link>

        <nav aria-label="Principal" className="ml-auto">
          <ul className="flex items-center gap-4 text-[12px] sm:gap-6 sm:text-[13px]">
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

        <SearchForm inputId="site-search-q" compact className="order-last sm:order-none" />
      </Container>
    </header>
  );
}
