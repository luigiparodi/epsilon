import { ObjectId } from 'mongodb';
import { describe, expect, it } from 'vitest';
import { buildArticleJsonLd, buildCollectionJsonLd } from '@/modules/content/seo';
import { SITE_LOCALE, SITE_NAME } from '@/lib/site';
import type { PostDetail } from '@/modules/content/repository';

const published = new Date('2026-10-31T12:00:00.000Z');
const updated = new Date('2026-11-15T09:30:00.000Z');

const post: PostDetail = {
  id: new ObjectId(),
  slug: 'bienvenida-a-epsilon',
  title: 'Bienvenida a Epsilon',
  excerpt: 'Qué es este sitio y qué vas a encontrar.',
  postType: 'article',
  status: 'published',
  featured: true,
  coverImage: '/images/covers/bienvenida-a-epsilon.webp',
  publishedAt: published,
  updatedAt: updated,
  content: [],
  contentSchemaVersion: 2,
};

describe('JSON-LD de artículo', () => {
  it('describe la entrada con datos reales y la URL canónica', () => {
    const jsonLd = buildArticleJsonLd(post, new URL('https://epsilon.test'));

    expect(jsonLd).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'Bienvenida a Epsilon',
      description: 'Qué es este sitio y qué vas a encontrar.',
      url: 'https://epsilon.test/blog/bienvenida-a-epsilon',
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': 'https://epsilon.test/blog/bienvenida-a-epsilon',
      },
      inLanguage: 'es',
      datePublished: published.toISOString(),
      dateModified: updated.toISOString(),
      image: 'https://epsilon.test/images/covers/bienvenida-a-epsilon.webp',
      author: { '@type': 'Person', name: 'Luigi Parodi' },
    });
  });

  it('omite la fecha de publicación cuando la entrada no la tiene', () => {
    const jsonLd = buildArticleJsonLd(
      { ...post, publishedAt: undefined, status: 'draft', coverImage: undefined },
      new URL('https://epsilon.test'),
    );

    expect(jsonLd).not.toHaveProperty('datePublished');
    expect(jsonLd).not.toHaveProperty('image');
    expect(jsonLd.dateModified).toBe(updated.toISOString());
  });

  it('es serializable y no contiene valores indefinidos', () => {
    const jsonLd = buildArticleJsonLd(post, new URL('https://epsilon.test'));
    const serialized = JSON.parse(JSON.stringify(jsonLd)) as Record<string, unknown>;

    expect(serialized['@type']).toBe('Article');
    expect(Object.values(jsonLd).every((value) => value !== undefined)).toBe(true);
  });

  it('usa /work como URL canónica y añade el stack como keywords', () => {
    const jsonLd = buildArticleJsonLd(
      {
        ...post,
        slug: 'panel-editorial',
        postType: 'case_study',
        caseStudy: {
          role: 'Tech lead',
          year: 2026,
          stack: ['Next.js', 'MongoDB'],
          outcomes: [],
          links: [],
        },
      },
      new URL('https://epsilon.test'),
    );

    expect(jsonLd.url).toBe('https://epsilon.test/work/panel-editorial');
    expect(jsonLd.mainEntityOfPage['@id']).toBe(
      'https://epsilon.test/work/panel-editorial',
    );
    expect(jsonLd.keywords).toEqual(['Next.js', 'MongoDB']);
  });
});

describe('JSON-LD de colecciones', () => {
  const siteUrl = new URL('https://epsilon.test');

  it('describe una etiqueta con sus entradas visibles en orden', () => {
    const jsonLd = buildCollectionJsonLd(
      {
        name: 'Etiqueta: Arquitectura',
        description: 'Entradas con la etiqueta Arquitectura en Epsilon.',
        path: '/tags/arquitectura',
        items: [
          { name: 'Bienvenida a Epsilon', path: '/blog/bienvenida-a-epsilon' },
          { name: 'Rediseño del panel editorial', path: '/work/rediseno-del-panel-editorial' },
        ],
      },
      siteUrl,
    );

    expect(jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Etiqueta: Arquitectura',
      description: 'Entradas con la etiqueta Arquitectura en Epsilon.',
      url: 'https://epsilon.test/tags/arquitectura',
      inLanguage: SITE_LOCALE,
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: 'https://epsilon.test' },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: 2,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            url: 'https://epsilon.test/blog/bienvenida-a-epsilon',
            name: 'Bienvenida a Epsilon',
          },
          {
            '@type': 'ListItem',
            position: 2,
            url: 'https://epsilon.test/work/rediseno-del-panel-editorial',
            name: 'Rediseño del panel editorial',
          },
        ],
      },
    });
  });

  it('describe una serie paginada con las URLs absolutas de sus partes', () => {
    const jsonLd = buildCollectionJsonLd(
      {
        name: 'Serie: Construir Epsilon',
        description: 'Partes visibles de la serie Construir Epsilon.',
        path: '/tags/arquitectura?page=2',
        items: [{ name: 'Parte 2', path: '/blog/parte-2' }],
      },
      siteUrl,
    );

    expect(jsonLd.url).toBe('https://epsilon.test/tags/arquitectura?page=2');
    expect(jsonLd.mainEntity.numberOfItems).toBe(1);
    expect(jsonLd.mainEntity.itemListElement[0]).toMatchObject({
      position: 1,
      url: 'https://epsilon.test/blog/parte-2',
    });
  });

  it('admite una colección sin entradas', () => {
    const jsonLd = buildCollectionJsonLd(
      { name: 'Etiqueta: Vacía', description: 'Sin entradas.', path: '/tags/vacia', items: [] },
      siteUrl,
    );

    expect(jsonLd.mainEntity.numberOfItems).toBe(0);
    expect(jsonLd.mainEntity.itemListElement).toEqual([]);
  });
});
