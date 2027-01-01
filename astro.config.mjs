import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://gopinas.org',
  trailingSlash: 'always',
  redirects: {
    '/about-go.html': '/about-go/',
    '/about.html': '/about/',
    '/press-kit.html': '/press-kit/',
    '/playmeets': '/events/playmeets/',
    '/meetups': '/events/playmeets/#bgc',
    '/meetup': '/events/playmeets/#bgc',
    '/events/gopinas-bgc-saturday-meetups': '/events/playmeets/#bgc',
    '/news/gopinas-bgc-meetup-2026-02-07': '/events/playmeets/#bgc',
    '/news/gopinas-bgc-meetup-2026-02-21': '/events/playmeets/#bgc',
    '/news/gopinas-bgc-meetup-2026-02-28': '/events/playmeets/#bgc',
    '/news/gopinas-bgc-meetup-2026-03-21': '/events/playmeets/#bgc',
    '/news/gopinas-bgc-meetup-2026-03-28': '/events/playmeets/#bgc',
    '/news/gopinas-bgc-no-meetup-2026-04-04': '/events/playmeets/#bgc',
    '/news/gopinas-bgc-playmeet-2026-02-07': '/events/playmeets/#playmeet-2026-02-07-bgc-playmeet',
    '/news/gopinas-bgc-playmeet-2026-02-21': '/events/playmeets/#playmeet-2026-02-21-bgc-playmeet',
    '/news/gopinas-bgc-playmeet-2026-02-28': '/events/playmeets/#playmeet-2026-02-28-bgc-playmeet',
    '/news/gopinas-bgc-playmeet-2026-03-21': '/events/playmeets/#playmeet-2026-03-21-bgc-playmeet',
    '/news/gopinas-bgc-playmeet-2026-03-28': '/events/playmeets/#playmeet-2026-03-28-bgc-playmeet',
  },
  integrations: [sitemap()],
});
