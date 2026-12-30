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

export type PlaymeetClubIndexEntry = {
  slug: string;
  name: string;
  venue: string;
  manifest_url: string;
  event_count: number;
  photo_count: number;
  latest_date: string;
};

export type PlaymeetClub = {
  slug: string;
  name: string;
  venue: string;
  events: Playmeet[];
};

export const PLAYMEET_PREVIEW_COUNT = 6;

const DEFAULT_PHOTOS_BASE_URL = 'https://media.gopinas.org';

/** Photo/manifest host. Override with PUBLIC_PHOTOS_BASE_URL. */
export const PUBLIC_PHOTOS_BASE_URL = (
  import.meta.env.PUBLIC_PHOTOS_BASE_URL || DEFAULT_PHOTOS_BASE_URL
).replace(/\/$/, '');

export const PLAYMEETS_INDEX_URL = `${PUBLIC_PHOTOS_BASE_URL}/events/playmeets/index.json`;

const playmeetPhotoSchema = z.object({
  full_url: z.string().url().startsWith(`${PUBLIC_PHOTOS_BASE_URL}/`),
  thumb_url: z.string().url().startsWith(`${PUBLIC_PHOTOS_BASE_URL}/`),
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
  photos: z.array(playmeetPhotoSchema).min(1),
});

const clubIndexEntrySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  venue: z.string().min(1),
  manifest_url: z.string().url().startsWith(`${PUBLIC_PHOTOS_BASE_URL}/`),
  event_count: z.number().int().nonnegative(),
  photo_count: z.number().int().nonnegative(),
  latest_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const playmeetsIndexSchema = z.object({
  clubs: z.array(clubIndexEntrySchema).min(1),
  updated: z.string().min(1),
});

const clubManifestSchema = z.object({
  club: z.string().min(1),
  name: z.string().min(1),
  venue: z.string().min(1),
  events: z.array(playmeetSchema).min(1),
});

async function fetchJson(url: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to fetch ${url}: ${detail}`);
  }

  if (!response.ok) {
    throw new Error(`Request failed (${response.status} ${response.statusText}): ${url}`);
  }

  try {
    return await response.json();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Response from ${url} is not valid JSON: ${detail}`);
  }
}

export async function loadPlaymeetClubs(): Promise<PlaymeetClub[]> {
  const indexData = await fetchJson(PLAYMEETS_INDEX_URL);
  const index = playmeetsIndexSchema.safeParse(indexData);
  if (!index.success) {
    throw new Error(`Playmeets index from ${PLAYMEETS_INDEX_URL} is invalid: ${index.error.message}`);
  }

  const clubs: PlaymeetClub[] = [];
  for (const club of index.data.clubs) {
    const manifestData = await fetchJson(club.manifest_url);
    const manifest = clubManifestSchema.safeParse(manifestData);
    if (!manifest.success) {
      throw new Error(
        `Playmeets manifest from ${club.manifest_url} is invalid: ${manifest.error.message}`,
      );
    }
    if (manifest.data.events.length === 0) {
      throw new Error(`Playmeets manifest from ${club.manifest_url} has no events`);
    }
    clubs.push({
      slug: club.slug,
      name: manifest.data.name || club.name,
      venue: manifest.data.venue || club.venue,
      events: sortPlaymeetsNewestFirst(manifest.data.events),
    });
  }

  if (clubs.length === 0) {
    throw new Error(`Playmeets index from ${PLAYMEETS_INDEX_URL} listed no clubs`);
  }

  return clubs;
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
