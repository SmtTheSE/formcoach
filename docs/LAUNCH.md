# SokKyaMal launch checklist

What is production-ready in the code today, and what only the owner can do before selling.

## Done in the code

| Area | What is in place |
| --- | --- |
| Brand | Product name, tagline and legal identity in one file: `src/lib/brand.ts`. New "S" logo, favicons, install icons (192, 512, maskable), social preview image. |
| Licensing | Only commercial-use sources (CC0, Unlicense, CC BY, CC BY-SA). The catalog build refuses NC/ND content; tests fail if any slips in. Every third-party item keeps its author, licence and link; Credits page and `NOTICE.md` list all sources. |
| Media | CC0 studio renders are self-hosted (`public/media/oi`, 6.6 MB) — no dependency on a third-party CDN. wger / Wikimedia reference media loads only when a user opens the credited Reference panel. |
| Legal pages | `/terms`, `/privacy`, `/disclaimer` (health & safety), linked from every screen. One-time health notice on first visit. Privacy text matches what the app actually does: no accounts, cookies, analytics or tracking. |
| Security | Content-Security-Policy with hashed inline scripts (meta tag, works on GitHub Pages). `dist/_headers` adds HSTS, nosniff, frame-deny, referrer and permissions policies, and cache rules on Cloudflare Pages / Netlify. |
| URLs & SEO | Clean URLs (`/planner`, `/credits`, `/?e=exercise-id`); old `#/` links redirect. Canonical URL, Open Graph/Twitter cards, JSON-LD, per-page titles, generated `sitemap.xml` (925 URLs) and `robots.txt`. |
| Reliability | Error boundaries around the app and each page, auto-recovery after a new deploy, offline app shell. |
| Quality gates | CI runs lint, the unit tests (incl. licensing, media and brand checks) and the production build on every push. |

## Owner to-do before selling

1. **Fill in your legal identity** in `src/lib/brand.ts`: `company`, `contactEmail`, `jurisdiction`. The Terms and Privacy pages use them.
2. **Legal review.** The Terms, Privacy and Health pages are solid templates, not legal advice. Have a lawyer in your market review them, especially before taking payments or adding accounts.
3. **Trademark.** No app named "SokKyaMal" was found, but run a formal search (USPTO / WIPO Global Brand Database / your national office) and consider registering it in classes 9, 41 and 42.
4. **Domain and hosting.** Buy a domain (e.g. `sokkyamal.com`). Recommended: Cloudflare Pages (free; uses `_headers` and `_redirects`):
   - Build command `npm run build`, output `dist`
   - Environment: `VITE_BASE=/`, `VITE_SITE_URL=https://your-domain/`
   - GitHub Pages keeps working with the defaults (`/formcoach/`).
5. **Code licence.** `LICENSE` is still MIT, which lets anyone copy and resell the code. If you hold the copyright, switch the app code to "All rights reserved" (third-party content keeps its own licences).
6. **Git history.** Older commits still contain the removed non-commercial RepDB files. If you sell or hand over the repository, start a fresh repository from the current `main`.
7. **Payments (when ready).** Use a merchant of record (Paddle or Lemon Squeezy) so global sales tax is handled for you. Typical split: free library; paid planner, saved plans and printable programmes. Adding accounts or payments means updating the Privacy page and CSP first.
8. **Analytics (optional).** If you add any (e.g. Cloudflare Web Analytics or Plausible — both cookie-free), add the host to the CSP in `scripts/postbuild.mjs` and describe it on the Privacy page.
9. **Device testing.** Test on a real iPhone (Safari) and Android phone (Chrome): install-to-home-screen, offline mode, planner on small screens.
10. **Content gaps to consider.** Every exercise shows a demonstration, but most are labelled stand-ins ("Similar" or "Same muscles"), not the exact move: own render or video on 390 detailed and 126 name-only rows. Real per-exercise video needs a paid library or your own filming (hand-picked stand-ins live in `scripts/demo-overrides.json`). Name-only rows are hidden by default; instructions are English only.

## Release routine

```bash
npm run lint && npm test && npm run build   # same gates as CI
npm run catalog                              # only when refreshing the exercise data (needs fetch-sources first)
```
