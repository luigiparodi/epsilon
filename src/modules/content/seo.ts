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
export interface CollectionJsonLd {
  '@context': 'https://schema.org';
  '@type': 'CollectionPage';
  name: string;
  description: string;
  url: string;
  inLanguage: string;
  isPartOf: { '@type': 'WebSite'; name: string; url: string };
  mainEntity: {
    '@type': 'ItemList';
    numberOfItems: number;
    itemListElement: Array<{
      '@type': 'ListItem';
      position: number;
      url: string;
      name: string;
    }>;
  };
}

export interface CollectionJsonLdInput {
  name: string;
  description: string;
  path: string;
  items: ReadonlyArray<{ name: string; path: string }>;
}

/**
 * JSON-LD `CollectionPage` para etiquetas y series. Describe solo las entradas
 * visibles que la página ya muestra, en el orden recibido, y declara el sitio
 * como contenedor.
 */
export function buildCollectionJsonLd(
  input: CollectionJsonLdInput,
  siteUrl: URL,
): CollectionJsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: input.name,
    description: input.description,
    url: new URL(input.path, siteUrl).toString(),
    inLanguage: SITE_LOCALE,
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: siteUrl.origin },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: input.items.length,
      itemListElement: input.items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: new URL(item.path, siteUrl).toString(),
        name: item.name,
      })),
    },
  };
}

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
