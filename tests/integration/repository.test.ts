import type { Db } from 'mongodb';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { findVisiblePostBySlug, listVisiblePosts, listVisibleSitemapEntries, findFeaturedVisiblePost, loadHomepagePosts } from '@/modules/content/repository';
import { seedDatabase } from '@/db/seed';
import {
  describeWithDatabase,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './support/mongo';

const now = new Date('2026-11-26T12:00:00.000Z');
const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1_000);

describeWithDatabase('repositorio de contenido', () => {
  let db: Db;

  beforeAll(async () => {
    db = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    await seedDatabase(db, { adminEmail: 'admin@epsilon.test', adminPassword: 'dev-pass', now });
  });

  describe('listVisiblePosts', () => {
    it('solo lista publicadas mientras la programada no llegó a su fecha', async () => {
      const result = await listVisiblePosts(db, { now });

      expect(result.total).toBe(5);
      expect(result.items.map((item) => item.slug)).toEqual([
        'bienvenida-a-epsilon',
        'construir-epsilon-lo-que-viene',
        'construir-epsilon-el-descubrimiento',
        'construir-epsilon-el-problema',
        'rediseno-del-panel-editorial',
      ]);
      expect(result.items[0]?.status).toBe('published');
    });

    it('incluye la programada cuando su fecha ya pasó, ordenada por fecha descendente', async () => {
      const result = await listVisiblePosts(db, { now: inThreeDays });

      expect(result.total).toBe(6);
      expect(result.items.map((item) => item.slug)).toEqual([
        'arquitectura-de-la-plataforma',
        'bienvenida-a-epsilon',
        'construir-epsilon-lo-que-viene',
        'construir-epsilon-el-descubrimiento',
        'construir-epsilon-el-problema',
        'rediseno-del-panel-editorial',
      ]);
    });

    it('nunca lista borradores ni archivadas', async () => {
      const result = await listVisiblePosts(db, { now: inThreeDays, pageSize: 50 });
      const slugs = result.items.map((item) => item.slug);

      expect(slugs).not.toContain('borrador-de-ejemplo');
      expect(slugs).not.toContain('entrada-archivada');
    });

    it('separa casos de estudio del archivo de blogs', async () => {
      const work = await listVisiblePosts(db, { now, postTypes: ['case_study'] });
      const blog = await listVisiblePosts(db, {
        now,
        postTypes: ['article', 'deep_dive'],
      });

      expect(work.items.map((item) => item.slug)).toEqual([
        'rediseno-del-panel-editorial',
      ]);
      expect(work.items[0]?.caseStudy?.role).toBe('Diseño y desarrollo');
      expect(blog.items.map((item) => item.slug)).toEqual([
        'bienvenida-a-epsilon',
        'construir-epsilon-lo-que-viene',
        'construir-epsilon-el-descubrimiento',
        'construir-epsilon-el-problema',
      ]);
    });

    it('pagina con límites y calcula el total de páginas', async () => {
      const first = await listVisiblePosts(db, { now: inThreeDays, pageSize: 1, page: 1 });
      const second = await listVisiblePosts(db, { now: inThreeDays, pageSize: 1, page: 2 });

      expect(first.totalPages).toBe(6);
      expect(first.items).toHaveLength(1);
      expect(second.items).toHaveLength(1);
      expect(first.items[0]?.slug).not.toBe(second.items[0]?.slug);
    });

    it('devuelve una página vacía fuera de rango sin romper', async () => {
      const result = await listVisiblePosts(db, { now, page: 9 });

      expect(result.items).toEqual([]);
      expect(result.page).toBe(9);
      expect(result.total).toBe(5);
    });
  });

  describe('findFeaturedVisiblePost y portada', () => {
    it('devuelve la entrada destacada visible y no repite el hero en la lista', async () => {
      const featured = await findFeaturedVisiblePost(db, now);

      expect(featured?.slug).toBe('bienvenida-a-epsilon');
      expect(featured?.featured).toBe(true);

      const homepage = await loadHomepagePosts(db, now);

      expect(homepage.explicit).toBe(true);
      expect(homepage.featured?.slug).toBe('bienvenida-a-epsilon');
      expect(homepage.latest.map((item) => item.slug)).toEqual([
        'construir-epsilon-lo-que-viene',
        'construir-epsilon-el-descubrimiento',
        'construir-epsilon-el-problema',
        'rediseno-del-panel-editorial',
      ]);
      expect(homepage.total).toBe(5);
    });

    it('incluye las demás visibles en la lista de últimas notas', async () => {
      const homepage = await loadHomepagePosts(db, inThreeDays);

      expect(homepage.featured?.slug).toBe('bienvenida-a-epsilon');
      expect(homepage.latest.map((item) => item.slug)).toEqual([
        'arquitectura-de-la-plataforma',
        'construir-epsilon-lo-que-viene',
        'construir-epsilon-el-descubrimiento',
        'construir-epsilon-el-problema',
        'rediseno-del-panel-editorial',
      ]);
      expect(homepage.total).toBe(6);
    });

    it('permite destacar una entrada más reciente y quitar la anterior', async () => {
      await db
        .collection('posts')
        .updateOne({ currentSlug: 'arquitectura-de-la-plataforma' }, { $set: { featured: true } });
      await db
        .collection('posts')
        .updateOne({ currentSlug: 'bienvenida-a-epsilon' }, { $unset: { featured: '' } });

      const homepage = await loadHomepagePosts(db, inThreeDays);

      expect(homepage.explicit).toBe(true);
      expect(homepage.featured?.slug).toBe('arquitectura-de-la-plataforma');
      expect(homepage.latest.map((item) => item.slug)).toEqual([
        'bienvenida-a-epsilon',
        'construir-epsilon-lo-que-viene',
        'construir-epsilon-el-descubrimiento',
        'construir-epsilon-el-problema',
        'rediseno-del-panel-editorial',
      ]);
    });

    it('cae en la última publicada cuando no hay ninguna destacada', async () => {
      await db
        .collection('posts')
        .updateMany({ featured: true }, { $unset: { featured: '' } });

      const homepage = await loadHomepagePosts(db, inThreeDays);

      expect(homepage.explicit).toBe(false);
      expect(homepage.featured?.slug).toBe('arquitectura-de-la-plataforma');
      expect(homepage.latest.map((item) => item.slug)).toEqual([
        'bienvenida-a-epsilon',
        'construir-epsilon-lo-que-viene',
        'construir-epsilon-el-descubrimiento',
        'construir-epsilon-el-problema',
        'rediseno-del-panel-editorial',
      ]);
    });
  });

  describe('listVisibleSitemapEntries', () => {
    it('solo incluye entradas visibles para un visitante anónimo', async () => {
      const nowEntries = await listVisibleSitemapEntries(db, now);
      const laterEntries = await listVisibleSitemapEntries(db, inThreeDays);

      expect(nowEntries.map((entry) => entry.slug)).toEqual([
        'bienvenida-a-epsilon',
        'construir-epsilon-lo-que-viene',
        'construir-epsilon-el-descubrimiento',
        'construir-epsilon-el-problema',
        'rediseno-del-panel-editorial',
      ]);
      expect(laterEntries.map((entry) => entry.slug)).toEqual([
        'arquitectura-de-la-plataforma',
        'bienvenida-a-epsilon',
        'construir-epsilon-lo-que-viene',
        'construir-epsilon-el-descubrimiento',
        'construir-epsilon-el-problema',
        'rediseno-del-panel-editorial',
      ]);
      expect(laterEntries[0]?.updatedAt).toBeInstanceOf(Date);
      expect(laterEntries[0]?.postType).toBe('deep_dive');
      expect(nowEntries.at(-1)?.postType).toBe('case_study');
    });

    it('no incluye borradores ni archivadas', async () => {
      const entries = await listVisibleSitemapEntries(db, inThreeDays);
      const slugs = entries.map((entry) => entry.slug);

      expect(slugs).not.toContain('borrador-de-ejemplo');
      expect(slugs).not.toContain('entrada-archivada');
    });
  });

  describe('findVisiblePostBySlug', () => {
    it('resuelve una entrada publicada con su contenido', async () => {
      const result = await findVisiblePostBySlug(db, 'bienvenida-a-epsilon', now);

      expect(result?.historical).toBe(false);
      expect(result?.post.title).toBe('Bienvenida a Epsilon');
      expect(result?.post.content.length).toBeGreaterThan(0);
    });

    it('no resuelve borradores, archivadas ni slugs inexistentes', async () => {
      expect(await findVisiblePostBySlug(db, 'borrador-de-ejemplo', now)).toBeNull();
      expect(await findVisiblePostBySlug(db, 'entrada-archivada', now)).toBeNull();
      expect(await findVisiblePostBySlug(db, 'no-existe', now)).toBeNull();
    });

    it('respeta la fecha de una entrada programada', async () => {
      expect(await findVisiblePostBySlug(db, 'arquitectura-de-la-plataforma', now)).toBeNull();

      const later = await findVisiblePostBySlug(db, 'arquitectura-de-la-plataforma', inThreeDays);
      expect(later?.post.slug).toBe('arquitectura-de-la-plataforma');
    });

    it('marca como histórico un slug anterior que apunta a la entrada actual', async () => {
      const current = await db.collection('posts').findOne({ currentSlug: 'bienvenida-a-epsilon' });

      await db.collection('slugs').insertOne({
        slug: 'bienvenida',
        postId: current?._id,
        kind: 'historical',
        createdAt: now,
      });

      const result = await findVisiblePostBySlug(db, 'bienvenida', now);

      expect(result?.historical).toBe(true);
      expect(result?.post.slug).toBe('bienvenida-a-epsilon');
    });
  });
});
