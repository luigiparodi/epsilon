import { SITE_AUTHOR, SITE_LOCALE, SITE_NAME } from '@/lib/site';
import { publicPath } from './paths';
import type { PostDetail } from './repository';

export interface ArticleJsonLd {
  '@context': 'https://schema.org';
  '@type': 'Article';
  headline: string;
  description: string;
  url: string;
  mainEntityOfPage: { '@type': 'WebPage'; '@id': string };
  inLanguage: string;
  datePublished?: string;
  dateModified: string;
  image?: string;
  keywords?: string[];
  author: { '@type': 'Person'; name: string };
  publisher: { '@type': 'Organization'; name: string; url: string };
}

/**
 * Construye el JSON-LD `Article` solo con datos que existen en la entrada. Los
 * campos opcionales se omiten en lugar de rellenarse con valores inventados.
 * La URL canónica sale de `publicPath`, así un caso de estudio nunca declara
 * `/blog` como su dirección.
 */
export function buildArticleJsonLd(post: PostDetail, siteUrl: URL): ArticleJsonLd {
  const url = new URL(publicPath(post), siteUrl).toString();
  const keywords = post.caseStudy?.stack.filter((item) => item.length > 0) ?? [];

  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    inLanguage: SITE_LOCALE,
    ...(post.publishedAt ? { datePublished: post.publishedAt.toISOString() } : {}),
    dateModified: post.updatedAt.toISOString(),
    ...(post.coverImage
      ? { image: new URL(post.coverImage, siteUrl).toString() }
      : {}),
    ...(keywords.length > 0 ? { keywords } : {}),
    author: { '@type': 'Person', name: SITE_AUTHOR },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: siteUrl.origin },
  };
}
