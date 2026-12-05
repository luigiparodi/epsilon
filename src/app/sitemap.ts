import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';
import { getVisibleSitemapEntries } from '@/modules/content/cache';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const entries: MetadataRoute.Sitemap = [
    {
      url: new URL('/', base).toString(),
      changeFrequency: 'monthly',
      priority: 1,
    },
    {
      url: new URL('/blog', base).toString(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: new URL('/about', base).toString(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ];

  try {
    const posts = await getVisibleSitemapEntries();

    for (const post of posts) {
      entries.push({
        url: new URL(`/blog/${post.slug}`, base).toString(),
        lastModified: post.updatedAt,
        changeFrequency: 'monthly',
        priority: 0.7,
      });
    }
  } catch (error) {
    console.error('No se pudo generar el sitemap con las entradas publicadas.', error);
  }

  return entries;
}
