# Cogni SEO audit — before and after

Audit date: December 29, 2026
Site: https://cogni.morrowoodstudio.dev

## Before (production crawl)

- 14 pages crawled, all 200 and indexable.
- 5 medium issues: duplicate title and meta description on `/` and `/sign-in`; sign-in classified as an authentication gate.
- 14 × no canonical declared.
- 14 × no structured data detected.
- 56 social metadata issues: missing Open Graph title, description, image and Twitter card.
- Missing `llms.txt`, `/pricing.md` and `sitemap.xml`; robots.txt only contained Cloudflare content-signal comments with no sitemap.
- No HSTS header.
- Only 14 public pages; no dedicated feature, trade use-case or guide pages.

## After (local crawl before deploy)

- 28 public HTML pages crawled, all 200 and indexable; sign-in, onboarding, embed, invite and app routes carry noindex or robots disallow rules.
- 0 metadata issues, 0 canonical issues, 0 structured-data issues, 0 social metadata issues.
- Canonical, Open Graph, Twitter and JSON-LD present across public pages.
- `robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt`, `pricing.md` and `og-image.png` served successfully.
- Sign-in and onboarding remain crawlable so search engines can read their `noindex` meta tags; private app, embed and invite routes stay disallowed.
- HSTS header added to all responses.
- Internal links observed rose from 163 to 577, with contextual links between homepage features, feature pages, use cases, comparisons, guides and footer.
- Remaining local-only crawl notes: canonical URLs point at the production origin (expected on localhost) and development responses are uncompressed.

## Post-deploy verification checklist

- Re-run `seo crawl --url https://cogni.morrowoodstudio.dev --json` after deploy.
- Confirm `/sitemap.xml` uses only production URLs and `/robots.txt` references it.
- Confirm `/llms.txt`, `/llms-full.txt`, `/pricing.md`, `/og-image.png` return 200.
- Confirm sign-in and app routes render `noindex`.
- Validate JSON-LD via Schema.org validator / Rich Results Test for forked types.
