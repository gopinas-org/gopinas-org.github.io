import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { assertEventScope, assertNewsScope } from './lib/chapters';

function assertArchivePublishedFields(): void {
  const dir = join(process.cwd(), 'src/content/events');
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.md')) continue;
    const text = readFileSync(join(dir, name), 'utf8');
    if (!/^type:\s/m.test(text)) continue;
    const match = text.match(/^published:\s*(.*)$/m);
    if (!match) {
      throw new Error(`${name} is missing required field published`);
    }
    const value = match[1].trim();
    if (value !== 'true' && value !== 'false') {
      throw new Error(`${name} published must be a boolean, received ${value}`);
    }
  }
}

assertArchivePublishedFields();

function newsFrontmatter(text: string): string {
  if (!text.startsWith('---')) return '';
  const end = text.indexOf('\n---', 3);
  return end === -1 ? text : text.slice(0, end);
}

function frontmatterValue(text: string, field: string): string | undefined {
  const match = newsFrontmatter(text).match(new RegExp(`^${field}:\\s*(.*)$`, 'm'));
  if (!match) return undefined;
  const raw = match[1].trim();
  if (!raw || raw === 'null' || raw === '~') return undefined;
  return raw.replace(/^['"]|['"]$/g, '');
}

function assertNewsChapterFields(): void {
  const dir = join(process.cwd(), 'src/content/news');
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.md')) continue;
    const text = readFileSync(join(dir, name), 'utf8');
    assertNewsScope(name, frontmatterValue(text, 'chapter'), frontmatterValue(text, 'club'));
  }
}

assertNewsChapterFields();

const flickrAlbumSchema = z.object({
  href: z.string().url(),
  preview_src: z.string().url(),
  embed_title: z.string().optional(),
  preview_width: z.number().optional(),
  preview_height: z.number().optional(),
});

const news = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/news' }),
  schema: z
    .object({
      title: z.string(),
      date: z.coerce.date(),
      excerpt: z.string().optional(),
      image: z.string().optional(),
      image_alt: z.string().optional(),
      flickr_album: flickrAlbumSchema.optional(),
      chapter: z.string().regex(/^[a-z0-9-]+$/).optional(),
      club: z.string().regex(/^[a-z0-9-]+$/).optional(),
    }),
});

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    excerpt: z.string().optional(),
    image: z.string().optional(),
    image_alt: z.string().optional(),
    showcase: z.boolean().optional(),
    related_links: z
      .array(
        z.object({
          title: z.string(),
          url: z.string(),
        }),
      )
      .optional(),
  }),
});

const archivePhotoSchema = z.object({
  slug: z.string().min(1),
  full_key: z.string().regex(/^events\/[a-z0-9-]+\/[a-z0-9-]+-full\.webp$/).optional(),
  thumb_key: z.string().regex(/^events\/[a-z0-9-]+\/[a-z0-9-]+-thumb\.webp$/).optional(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  thumb_width: z.number().int().positive(),
  thumb_height: z.number().int().positive(),
  alt: z.string().min(1),
});

const archiveEventSchema = z
  .object({
    type: z.enum(['playmeet', 'tournament', 'workshop', 'meetup']),
    chapter: z.string().regex(/^[a-z0-9-]+$/).optional(),
    club: z.string().regex(/^[a-z0-9-]+$/).optional(),
    title: z.string().min(1),
    date: z.preprocess(
      (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value),
      z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    ),
    venue: z.string().min(1),
    published: z.boolean(),
    photos: z.array(archivePhotoSchema),
  })
  .superRefine((event, ctx) => {
    try {
      assertEventScope('archive event', event.chapter, event.club);
    } catch (error) {
      ctx.addIssue({
        code: 'custom',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

const listingEventSchema = z.object({
  title: z.string(),
  event_date: z.coerce.date(),
  end_date: z.coerce.date().optional(),
  location: z.string().optional(),
  registration_url: z.string().optional(),
  registration_embed_url: z.string().url().optional(),
  image: z.string().optional(),
  image_alt: z.string().optional(),
});

const events = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
  schema: z.union([archiveEventSchema, listingEventSchema]),
});

export const collections = { news, articles, events };
