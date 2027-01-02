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

export const EVENT_TYPES = ['playmeet', 'tournament', 'workshop', 'meetup'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type SiteEvent = {
  id: string;
  type: EventType;
  date: string;
  venue: string;
  title: string;
  chapter?: string;
  club?: string;
  published: boolean;
  photos: PlaymeetPhoto[];
};

export type Playmeet = SiteEvent;

export const PLAYMEET_PREVIEW_COUNT = 6;

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  playmeet: 'Playmeet',
  tournament: 'Tournament',
  workshop: 'Workshop',
  meetup: 'Meetup',
};

export const EVENT_TYPE_PLURALS: Record<EventType, string> = {
  playmeet: 'Playmeets',
  tournament: 'Tournaments',
  workshop: 'Workshops',
  meetup: 'Meetups',
};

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

function mapEventPhotos(entry: ArchiveEvent): PlaymeetPhoto[] {
  if (!entry.data.published) return [];
  return entry.data.photos.map((photo) => {
    if (Boolean(photo.full_key) !== Boolean(photo.thumb_key)) {
      throw new Error('Event ' + entry.id + ' photo ' + photo.slug + ' must define both full_key and thumb_key');
    }
    for (const key of [photo.full_key, photo.thumb_key]) {
      if (key && !key.startsWith('events/' + entry.id + '/' + entry.id + '-')) {
        throw new Error('Event ' + entry.id + ' photo ' + photo.slug + ' has a key for another event');
      }
    }
    if (
      photo.full_key &&
      photo.thumb_key &&
      photo.full_key.replace(/-full\.webp$/, '') !== photo.thumb_key.replace(/-thumb\.webp$/, '')
    ) {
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
  });
}

function toSiteEvent(entry: ArchiveEvent): SiteEvent {
  return {
    id: entry.id,
    type: entry.data.type,
    date: entry.data.date,
    venue: entry.data.venue,
    title: entry.data.title,
    chapter: entry.data.chapter,
    club: entry.data.club,
    published: entry.data.published,
    photos: mapEventPhotos(entry),
  };
}

function uniqueEvents(events: SiteEvent[]): SiteEvent[] {
  const seen = new Set<string>();
  const unique: SiteEvent[] = [];
  for (const event of events) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    unique.push(event);
  }
  return unique;
}

export async function loadPublishedEvents(): Promise<SiteEvent[]> {
  const events = await loadArchiveEvents();
  return uniqueEvents(
    events
      .filter((entry) => entry.data.published)
      .map(toSiteEvent)
      .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)),
  );
}

export async function loadPlaymeets(): Promise<Playmeet[]> {
  return (await loadPublishedEvents()).filter((event) => event.type === 'playmeet');
}

export function eventsForChapter(events: SiteEvent[], chapterSlug: string): SiteEvent[] {
  return events.filter((event) => event.chapter === chapterSlug);
}

export function eventsOfType(events: SiteEvent[], type: EventType): SiteEvent[] {
  return events.filter((event) => event.type === type);
}

export async function loadListingEvents(): Promise<ListingEvent[]> {
  return (await getCollection('events')).filter(isListingEvent);
}

export function playmeetsForChapter(playmeets: Playmeet[], chapterSlug: string): Playmeet[] {
  return eventsForChapter(playmeets, chapterSlug);
}

export function chapterSections(playmeets: Playmeet[]): { slug: string; name: string; playmeets: Playmeet[] }[] {
  return eventChapterSections(playmeets).map((section) => ({
    slug: section.slug,
    name: section.name,
    playmeets: section.events,
  }));
}

export function eventChapterSections(
  events: SiteEvent[],
): { slug: string; name: string; events: SiteEvent[] }[] {
  const sections = chapters.map((chapter) => ({
    slug: chapter.slug,
    name: chapter.name,
    events: eventsForChapter(events, chapter.slug),
  }));

  const federation = events.filter((event) => !event.chapter);
  if (federation.length > 0) {
    sections.push({ slug: 'gopinas', name: 'GoPinas', events: federation });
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
