import { z } from 'astro/zod';
import chaptersJson from '../data/chapters.json';

const clubSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  kind: z.enum(['community', 'school']),
  venue: z.string().nullable(),
  schedule: z.string().nullable(),
});

const contactSchema = z
  .object({
    email: z.string().email().nullable(),
    facebook: z.string().url().nullable(),
  })
  .nullable();

const chapterSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  region: z.string().nullable(),
  venue: z.string().nullable(),
  schedule: z.string().nullable(),
  contact: contactSchema,
  clubs: z.array(clubSchema),
});

export type ChapterClub = z.infer<typeof clubSchema>;
export type Chapter = z.infer<typeof chapterSchema>;

function parseChapters(data: unknown): Chapter[] {
  const parsed = z.array(chapterSchema).safeParse(data);
  if (!parsed.success) {
    throw new Error(`src/data/chapters.json is invalid: ${parsed.error.message}`);
  }

  const chapterSlugs = new Set<string>();
  const clubSlugs = new Set<string>();
  for (const chapter of parsed.data) {
    if (chapterSlugs.has(chapter.slug)) {
      throw new Error(`Duplicate chapter slug in chapters.json: ${chapter.slug}`);
    }
    chapterSlugs.add(chapter.slug);
    for (const club of chapter.clubs) {
      if (clubSlugs.has(club.slug)) {
        throw new Error(`Duplicate club slug in chapters.json: ${club.slug}`);
      }
      clubSlugs.add(club.slug);
    }
  }
  return parsed.data;
}

export const chapters: Chapter[] = parseChapters(chaptersJson);

export function getChapter(slug: string): Chapter | undefined {
  return chapters.find((chapter) => chapter.slug === slug);
}

export function findClub(slug: string): { chapter: Chapter; club: ChapterClub } | undefined {
  for (const chapter of chapters) {
    const club = chapter.clubs.find((item) => item.slug === slug);
    if (club) return { chapter, club };
  }
  return undefined;
}

export function assertEventScope(eventId: string, chapter?: string, club?: string): void {
  if (chapter && !getChapter(chapter)) {
    throw new Error(`Event ${eventId} names unknown chapter "${chapter}"`);
  }
  if (!club) return;
  const found = findClub(club);
  if (!found) {
    throw new Error(`Event ${eventId} names unknown club "${club}"`);
  }
  if (!chapter) {
    throw new Error(`Event ${eventId} names club "${club}" without a chapter`);
  }
  if (found.chapter.slug !== chapter) {
    throw new Error(
      `Event ${eventId} names club "${club}", which belongs to chapter "${found.chapter.slug}", not "${chapter}"`,
    );
  }
}

export function assertNewsScope(newsFile: string, chapter?: string, club?: string): void {
  const file = newsFile.endsWith('.md') ? newsFile : `${newsFile}.md`;
  if (chapter && !getChapter(chapter)) {
    throw new Error(`News file ${file} names unknown chapter "${chapter}"`);
  }
  if (!club) return;
  const found = findClub(club);
  if (!found) {
    throw new Error(`News file ${file} names unknown club "${club}"`);
  }
  if (!chapter) {
    throw new Error(`News file ${file} names club "${club}" without a chapter`);
  }
  if (found.chapter.slug !== chapter) {
    throw new Error(
      `News file ${file} names club "${club}", which belongs to chapter "${found.chapter.slug}", not "${chapter}"`,
    );
  }
}
