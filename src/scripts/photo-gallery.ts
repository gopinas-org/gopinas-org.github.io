import PhotoSwipeLightbox from 'photoswipe/lightbox';
import type PhotoSwipe from 'photoswipe';
import 'photoswipe/style.css';
import {
  parseGalleryHash,
  urlWithGalleryHash,
  urlWithoutGalleryHash,
} from '../lib/photoGalleryHash';

type LightboxWithPswp = PhotoSwipeLightbox & { pswp?: PhotoSwipe };

type GallerySlide = {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  msrc: string;
};

type GalleryInstance = {
  id: string;
  root: HTMLElement;
  slides: GallerySlide[];
  lightbox: LightboxWithPswp;
};

type GalleryHistoryState = {
  photoGallery?: boolean;
};

const galleries = new Map<string, GalleryInstance>();

let historyPushed = false;
let closingFromHistory = false;
let openingFromHash = false;
let activeGalleryId: string | null = null;

function isModifiedClick(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
}

function currentPswp(): PhotoSwipe | undefined {
  return window.pswp;
}

function applyDialogA11y(pswp: PhotoSwipe, gallery: GalleryInstance): void {
  const root = pswp.element;
  if (!root) return;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', gallery.root.getAttribute('data-gallery-label') || 'Photo viewer');
}

function revealThumb(gallery: GalleryInstance, index: number): HTMLElement | null {
  const thumb = gallery.root.querySelector<HTMLElement>(`a[data-photo-index="${index}"]`);
  const details = thumb?.closest('details');
  if (details && !details.open) details.open = true;
  return thumb;
}

function writeHash(galleryId: string, index: number, mode: 'push' | 'replace'): void {
  const url = urlWithGalleryHash(galleryId, index);
  const state: GalleryHistoryState = { photoGallery: true };
  if (mode === 'push') {
    history.pushState(state, '', url);
    historyPushed = true;
  } else {
    history.replaceState(state, '', url);
  }
}

function clearHashWithoutBack(): void {
  if (!parseGalleryHash(window.location.hash)) return;
  history.replaceState(history.state, '', urlWithoutGalleryHash());
}

function openGallery(gallery: GalleryInstance, index: number, mode: 'push' | 'replace' | 'none'): void {
  if (index < 0 || index >= gallery.slides.length) return;

  const pswp = currentPswp();
  if (pswp && activeGalleryId === gallery.id) {
    if (pswp.currIndex !== index) pswp.goTo(index);
    if (mode !== 'none') writeHash(gallery.id, index, mode === 'push' ? 'replace' : mode);
    return;
  }

  if (pswp && activeGalleryId !== gallery.id) {
    pswp.close();
  }

  revealThumb(gallery, index);
  activeGalleryId = gallery.id;
  if (mode === 'push' || mode === 'replace') writeHash(gallery.id, index, mode);
  gallery.lightbox.loadAndOpen(index);
}

function closeActiveGallery(): void {
  const pswp = currentPswp();
  if (pswp) pswp.close();
}

function syncFromLocation(): void {
  const target = parseGalleryHash(window.location.hash);
  if (!target) {
    if (currentPswp()) {
      closingFromHistory = true;
      closeActiveGallery();
    }
    historyPushed = false;
    return;
  }

  const gallery = galleries.get(target.galleryId);
  if (!gallery || target.index >= gallery.slides.length) {
    return;
  }

  openingFromHash = true;
  openGallery(gallery, target.index, 'none');
  openingFromHash = false;
}

function bindGallery(root: HTMLElement): void {
  if (root.dataset.galleryReady === 'true') return;
  const galleryId = root.dataset.galleryId;
  const dataEl = root.querySelector('[data-photo-gallery-data]');
  if (!galleryId || !dataEl?.textContent) return;

  let slides: GallerySlide[];
  try {
    slides = JSON.parse(dataEl.textContent) as GallerySlide[];
  } catch {
    return;
  }
  if (!Array.isArray(slides) || slides.length === 0) return;

  const lightbox = new PhotoSwipeLightbox({
    dataSource: slides,
    pswpModule: () => import('photoswipe'),
    loop: false,
    bgOpacity: 0.92,
    showHideAnimationType: 'fade',
    padding: { top: 56, bottom: 72, left: 12, right: 12 },
    closeTitle: 'Close photo viewer',
    arrowPrevTitle: 'Previous photo',
    arrowNextTitle: 'Next photo',
    zoomTitle: 'Zoom photo',
    preload: [1, 1],
    trapFocus: true,
    returnFocus: true,
    escKey: true,
    arrowKeys: true,
  }) as LightboxWithPswp;

  const gallery: GalleryInstance = { id: galleryId, root, slides, lightbox };

  lightbox.on('uiRegister', () => {
    const pswp = lightbox.pswp;
    if (!pswp) return;
    pswp.ui?.registerElement({
      name: 'photo-gallery-caption',
      order: 9,
      isButton: false,
      appendTo: 'root',
      html: '',
      onInit: (el, instance) => {
        instance.on('change', () => {
          el.textContent = String(instance.currSlide?.data.caption ?? '');
        });
      },
    });
  });

  lightbox.on('afterInit', () => {
    const pswp = lightbox.pswp;
    if (pswp) applyDialogA11y(pswp, gallery);
  });

  lightbox.on('change', () => {
    const pswp = lightbox.pswp;
    if (!pswp || activeGalleryId !== gallery.id) return;
    if (openingFromHash) return;
    writeHash(gallery.id, pswp.currIndex, 'replace');
  });

  lightbox.on('destroy', () => {
    if (activeGalleryId === gallery.id) activeGalleryId = null;
    if (closingFromHistory) {
      closingFromHistory = false;
      historyPushed = false;
      return;
    }
    if (historyPushed) {
      historyPushed = false;
      history.back();
      return;
    }
    clearHashWithoutBack();
  });

  lightbox.init();
  galleries.set(galleryId, gallery);
  root.dataset.galleryReady = 'true';

  root.addEventListener('click', (event) => {
    if (!(event instanceof MouseEvent) || isModifiedClick(event)) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>('a[data-photo-index]');
    if (!link || !root.contains(link)) return;
    const index = Number(link.dataset.photoIndex);
    if (!Number.isInteger(index) || index < 0 || index >= slides.length) return;
    event.preventDefault();
    const mode = currentPswp() ? 'replace' : 'push';
    openGallery(gallery, index, mode);
  });
}

function initPhotoGalleries(): void {
  document.querySelectorAll<HTMLElement>('[data-photo-gallery]').forEach(bindGallery);

  window.addEventListener('popstate', () => {
    syncFromLocation();
  });

  window.addEventListener('hashchange', () => {
    syncFromLocation();
  });

  if (parseGalleryHash(window.location.hash)) {
    syncFromLocation();
  }
}

initPhotoGalleries();

declare global {
  interface Window {
    pswp?: PhotoSwipe;
  }
}
