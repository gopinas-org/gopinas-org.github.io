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
