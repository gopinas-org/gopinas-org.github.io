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
  consent: 'pending' | 'approved';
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
    .filter((entry) => entry.data.type === 'playmeet')
    .map((entry) => {
      const approved = entry.data.consent === 'approved';
      return {
        id: entry.id,
        date: entry.data.date,
        venue: entry.data.venue,
        title: entry.data.title,
        chapter: entry.data.chapter,
        club: entry.data.club,
        consent: entry.data.consent,
        photos: approved
          ? entry.data.photos.map((photo) => ({
              ...photo,
              full_url: eventPhotoUrl(entry.id, photo.slug, 'full'),
              thumb_url: eventPhotoUrl(entry.id, photo.slug, 'thumb'),
            }))
          : [],
      };
    })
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
    }))
    .filter((section) => section.playmeets.length > 0);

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
