import type { MetadataRoute } from 'next';
import { getDb } from '@/db/client';
import { getSiteUrl } from '@/lib/site';
import { listVisibleSitemapEntries } from '@/modules/content/repository';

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
  ];

  try {
    const db = await getDb();
    const posts = await listVisibleSitemapEntries(db);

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
