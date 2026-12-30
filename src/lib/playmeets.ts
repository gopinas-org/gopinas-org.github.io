import { z } from 'astro/zod';

export type PlaymeetPhoto = {
  full_url: string;
  thumb_url: string;
  width: number;
  height: number;
  thumb_width: number;
  thumb_height: number;
  alt: string;
};

export type Playmeet = {
  date: string;
  venue: string;
  title: string;
  photos: PlaymeetPhoto[];
};

export const PLAYMEET_PREVIEW_COUNT = 6;

/** Source of truth for the Playmeets archive. Fetched at build time. */
export const PLAYMEETS_MANIFEST_URL = 'https://media.gopinas.org/playmeets/manifest.json';

const MEDIA_ORIGIN = 'https://media.gopinas.org/';

const playmeetPhotoSchema = z.object({
  full_url: z.string().url().startsWith(MEDIA_ORIGIN),
  thumb_url: z.string().url().startsWith(MEDIA_ORIGIN),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  thumb_width: z.number().int().positive(),
  thumb_height: z.number().int().positive(),
  alt: z.string().min(1),
});

const playmeetSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  venue: z.string().min(1),
  title: z.string().min(1),
  photos: z.array(playmeetPhotoSchema),
});

const playmeetsManifestSchema = z.array(playmeetSchema).min(1);

export function parsePlaymeetsManifest(data: unknown): Playmeet[] {
  const parsed = playmeetsManifestSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(
      `Playmeets manifest from ${PLAYMEETS_MANIFEST_URL} is invalid: ${parsed.error.message}`,
    );
  }
  return parsed.data;
}

export async function loadPlaymeetsManifest(): Promise<Playmeet[]> {
  let response: Response;
  try {
    response = await fetch(PLAYMEETS_MANIFEST_URL);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to fetch playmeets manifest from ${PLAYMEETS_MANIFEST_URL}: ${detail}`);
  }

  if (!response.ok) {
    throw new Error(
      `Playmeets manifest request failed (${response.status} ${response.statusText}): ${PLAYMEETS_MANIFEST_URL}`,
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Playmeets manifest at ${PLAYMEETS_MANIFEST_URL} is not valid JSON: ${detail}`);
  }

  return parsePlaymeetsManifest(data);
}

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Human-readable playmeet date, e.g. "Saturday, 28 November 2026". */
export function formatPlaymeetDate(ymd: string): string {
  const match = YMD_RE.exec(ymd);
  if (!match) return ymd;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function sortPlaymeetsNewestFirst(playmeets: Playmeet[]): Playmeet[] {
  return [...playmeets].sort((a, b) => b.date.localeCompare(a.date));
}

export function photoCountLabel(count: number): string {
  return count === 1 ? '1 photo' : `${count} photos`;
}
