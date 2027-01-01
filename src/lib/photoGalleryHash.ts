/** Parse and build photo-gallery URL hashes such as `#2026-11-28-bgc-playmeet/4`. */

const GALLERY_HASH_RE = /^#?([a-z0-9]+(?:-[a-z0-9]+)*)\/([1-9]\d*)$/;

export type GalleryHashTarget = {
  galleryId: string;
  /** Zero-based photo index. */
  index: number;
};

export function parseGalleryHash(hash: string): GalleryHashTarget | null {
  const match = GALLERY_HASH_RE.exec(hash);
  if (!match) return null;
  const photoNumber = Number(match[2]);
  if (!Number.isInteger(photoNumber) || photoNumber < 1) return null;
  return { galleryId: match[1], index: photoNumber - 1 };
}

export function formatGalleryHash(galleryId: string, index: number): string {
  return `#${galleryId}/${index + 1}`;
}

export function urlWithGalleryHash(galleryId: string, index: number): string {
  return `${window.location.pathname}${window.location.search}${formatGalleryHash(galleryId, index)}`;
}

export function urlWithoutGalleryHash(): string {
  return `${window.location.pathname}${window.location.search}`;
}
