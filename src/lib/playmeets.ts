import { getCollection, type CollectionEntry } from 'astro:content';
import { assertEventScope, chapters, getChapter } from './chapters';

export type ArchiveEvent = CollectionEntry<'events'> & {
  data: Extract<CollectionEntry<'events'>['data'], { type: string }>;
};

export type ListingEvent = CollectionEntry<'events'> & {
  data: Extract<CollectionEntry<'events'>['data'], { event_date: Date }>;
};

export type PlaymeetPhoto = {
  slug: string;
  width: number;
  height: number;
  thumb_width: number;
  thumb_height: number;
  alt: string;
  full_url: string;
  thumb_url: string;
};

export type Playmeet = {
  id: string;
  date: string;
  venue: string;
  title: string;
  chapter?: string;
  club?: string;
  published: boolean;
  photos: PlaymeetPhoto[];
};

export const PLAYMEET_PREVIEW_COUNT = 6;

const DEFAULT_PHOTOS_BASE_URL = 'https://media.gopinas.org';

export const PUBLIC_PHOTOS_BASE_URL = (
  import.meta.env.PUBLIC_PHOTOS_BASE_URL || DEFAULT_PHOTOS_BASE_URL
).replace(/\/$/, '');

export function isArchiveEvent(entry: CollectionEntry<'events'>): entry is ArchiveEvent {
  return 'type' in entry.data;
}

export function isListingEvent(entry: CollectionEntry<'events'>): entry is ListingEvent {
  return 'event_date' in entry.data;
}

export function eventPhotoUrl(eventId: string, slug: string, size: 'full' | 'thumb'): string {
  return `${PUBLIC_PHOTOS_BASE_URL}/events/${eventId}/${size}/${slug}.webp`;
}

function expectedEventId(entry: ArchiveEvent): string {
  const scope = entry.data.chapter ?? 'gopinas';
  return `${entry.data.date}-${scope}-${entry.data.type}`;
}

export async function loadArchiveEvents(): Promise<ArchiveEvent[]> {
  const entries = (await getCollection('events')).filter(isArchiveEvent);
  for (const entry of entries) {
    assertEventScope(entry.id, entry.data.chapter, entry.data.club);
    const expected = expectedEventId(entry);
    if (entry.id !== expected) {
      throw new Error(`Event file ${entry.id}.md should be named ${expected}.md`);
    }
  }
  return entries;
}

export async function loadPlaymeets(): Promise<Playmeet[]> {
  const events = await loadArchiveEvents();
  return events
    .filter((entry) => entry.data.type === 'playmeet' && entry.data.published)
    .map((entry) => ({
      id: entry.id,
      date: entry.data.date,
      venue: entry.data.venue,
      title: entry.data.title,
      chapter: entry.data.chapter,
      club: entry.data.club,
      published: entry.data.published,
      photos: entry.data.photos.map((photo) => {
        if (Boolean(photo.full_key) !== Boolean(photo.thumb_key)) {
          throw new Error('Event ' + entry.id + ' photo ' + photo.slug + ' must define both full_key and thumb_key');
        }
        for (const key of [photo.full_key, photo.thumb_key]) {
          if (key && !key.startsWith('events/' + entry.id + '/' + entry.id + '-')) {
            throw new Error('Event ' + entry.id + ' photo ' + photo.slug + ' has a key for another event');
          }
        }
        if (photo.full_key && photo.thumb_key &&
            photo.full_key.replace(/-full\.webp$/, '') !== photo.thumb_key.replace(/-thumb\.webp$/, '')) {
          throw new Error('Event ' + entry.id + ' photo ' + photo.slug + ' has mismatched full and thumbnail keys');
        }
        return {
          ...photo,
          full_url: photo.full_key
            ? PUBLIC_PHOTOS_BASE_URL + '/' + photo.full_key
            : eventPhotoUrl(entry.id, photo.slug, 'full'),
          thumb_url: photo.thumb_key
            ? PUBLIC_PHOTOS_BASE_URL + '/' + photo.thumb_key
            : eventPhotoUrl(entry.id, photo.slug, 'thumb'),
        };
      }),
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

export async function loadListingEvents(): Promise<ListingEvent[]> {
  return (await getCollection('events')).filter(isListingEvent);
}

export function playmeetsForChapter(playmeets: Playmeet[], chapterSlug: string): Playmeet[] {
  return playmeets.filter((playmeet) => playmeet.chapter === chapterSlug);
}

export function chapterSections(playmeets: Playmeet[]): { slug: string; name: string; playmeets: Playmeet[] }[] {
  const sections = chapters
    .map((chapter) => ({
      slug: chapter.slug,
      name: chapter.name,
      playmeets: playmeetsForChapter(playmeets, chapter.slug),
    }));

  const federation = playmeets.filter((playmeet) => !playmeet.chapter);
  if (federation.length > 0) {
    sections.push({ slug: 'gopinas', name: 'GoPinas', playmeets: federation });
  }
  return sections;
}

export function chapterName(slug: string | undefined): string {
  if (!slug) return 'GoPinas';
  return getChapter(slug)?.name ?? slug;
}

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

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

export function photoCountLabel(count: number): string {
  return count === 1 ? '1 photo' : `${count} photos`;
}
