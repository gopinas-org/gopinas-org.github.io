# Deploy GoPinas! on Cloudflare Workers

This repo can publish the Astro static build to **Cloudflare Workers with static assets** through **Workers Builds**. Production will be [https://gopinas.org](https://gopinas.org).

**This is preparation only.** GitHub Pages stays the live host until DNS cutover. Do not remove or change [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml), [`public/CNAME`](../public/CNAME), or DNS as part of connecting Workers Builds.

Ticket: [GO-98](https://ryzeph.atlassian.net/browse/GO-98).

## What is already in the repo

| Item | Value |
| --- | --- |
| Wrangler config | [`wrangler.jsonc`](../wrangler.jsonc) — Worker name `gopinas-org`, assets from `./dist`, `404-page` handling |
| Astro `site` | `https://gopinas.org` (no `base` path) |
| Build output | `dist/` (`astro build`) |
| Node | [`.nvmrc`](../.nvmrc) pins **22**, matching the GitHub Pages workflow. `package.json` `engines` requires `>=22.12.0` (Astro 6). |
| Package manager | npm (`package-lock.json`) |

Workers Builds installs dependencies automatically from the lockfile (`npm ci` when `package-lock.json` is present). The standalone equivalent is `npm ci && npm run build`.

There is currently **no** `src/pages/404.astro`. Live GitHub Pages serves GitHub’s default 404 HTML. Wrangler is set to `not_found_handling: "404-page"` so a future `404.html` in `dist/` will be used. Until that file exists, unmatched paths still return HTTP 404 (Cloudflare’s generic empty 404 body).

## Workers Builds settings (Cloudflare dashboard)

Use the **Ryze Ventures** Cloudflare account. An org owner must install the Cloudflare GitHub app on `gopinas-org` for `gopinas-org/gopinas-org.github.io`.

The Worker name in the dashboard **must** be `gopinas-org` so it matches `wrangler.jsonc`.

1. **Workers & Pages** → **Create application** → connect GitHub → select `gopinas-org/gopinas-org.github.io`.
2. Production branch: `main`.
3. Root directory: `/` (repository root).
4. Enter:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Non-production / Preview command | `npx wrangler versions upload` |

5. Enable preview builds if you want PR / branch previews. Cloudflare’s current default Preview command is `npx wrangler preview`; set it to `npx wrangler versions upload` for this project so previews upload a Worker version and a Version URL without promoting production.
6. Save. The first production deploy must use `npx wrangler deploy` (`versions upload` cannot create a Worker that does not exist yet).
7. Verify the `*.workers.dev` URL (and any Version URLs) **before** touching DNS.

Do **not** add `gopinas.org` as a custom domain until the Workers build has been checked. Leave GitHub Pages DNS as it is until that cutover.

`.nvmrc` selects Node 22 on the Workers Builds image (the image default is Node 24). No extra `NODE_VERSION` variable is required unless you want to override the file.

## Custom domain (cutover — later)

Do this only after the Workers deploy is verified. Custom domains are **not** in `wrangler.jsonc` yet.

Current GitHub Pages DNS (record these again immediately before cutover):

| Name | Type | Content | Proxy |
| --- | --- | --- | --- |
| `gopinas.org` | A | `185.199.108.153` | DNS only |
| `gopinas.org` | A | `185.199.109.153` | DNS only |
| `gopinas.org` | A | `185.199.110.153` | DNS only |
| `gopinas.org` | A | `185.199.111.153` | DNS only |
| `www.gopinas.org` | CNAME | `gopinas-org.github.io` | DNS only |

Leave `media.gopinas.org` (R2) and mail records unchanged.

1. Confirm GitHub Pages still serves the site and the Pages workflow is green.
2. In **Workers & Pages** → `gopinas-org` → **Settings** → **Domains & Routes** → **Add** → **Custom Domain**, attach `gopinas.org`.
3. Apex custom domains cannot be added while the GitHub Pages A records still exist. Remove those four A records, then add the custom domain. Cloudflare creates the Worker DNS records and certificate.
4. `www` → apex redirect:
   - Remove the `www` CNAME to `gopinas-org.github.io`.
   - Add a **proxied** `A` record for `www` pointing at `192.0.2.0` (placeholder; Cloudflare intercepts it).
   - Add a Redirect Rule: `https://www.gopinas.org/*` → `https://gopinas.org/${path}` (301, preserve query string). See [Redirect from WWW to root](https://developers.cloudflare.com/rules/url-forwarding/examples/redirect-www-to-root/).
5. Spot-check `https://gopinas.org`, `https://www.gopinas.org`, the sitemap, and a missing path.
6. After Cloudflare is verified, disable the GitHub Pages workflow. Keep the workflow file until that point so Pages can keep deploying.

GitHub Pages custom domain settings can stay until rollback is no longer needed.

## Rollback (re-point DNS to GitHub Pages)

If Cloudflare production is wrong, put traffic back on GitHub Pages. Do not delete the Pages workflow or `public/CNAME`.

1. In the Worker, remove the `gopinas.org` custom domain (and any `www` custom domain if one was added).
2. Remove the `www` placeholder A record and the www→apex Redirect Rule if they were created.
3. Recreate the GitHub Pages records:
   - Apex `A` records for `gopinas.org`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (DNS only).
   - `www.gopinas.org` `CNAME` `gopinas-org.github.io` (DNS only).
4. Confirm **Settings → Pages** still lists `gopinas.org` as the custom domain. Re-add it if GitHub dropped it.
5. Confirm the **Deploy to GitHub Pages** workflow is enabled and `https://gopinas.org` serves GitHub again (`server: GitHub.com`).
6. Leave the Worker in place on `*.workers.dev` until you decide to retry cutover.

TTL is Auto on these records; allow time for caches to expire after the switch.
