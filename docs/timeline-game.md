# Timeline game development

Work on `timeline-game-dev`. The preview workflow builds the main Astro site
in `apps/megameal` on pushes to that branch. It uses GitHub Pages and has
no Cloudflare credentials. Production still deploys from pushes to `main`.
Avoid manually running the Cloudflare workflow to preview a branch. Its
deployment target is hardcoded to `main`.

## Preview

Set the repository's Pages source to **GitHub Actions**. If the first
build finished before setup, use **Re-run all jobs** to check again. If the
`github-pages` environment has a branch restriction, allow
`timeline-game-dev` in that environment. The expected project URL is
`https://greg-aster.github.io/megameal/timeline/`. This preview is public.
Only the preview build runs `scripts/prepare-timeline-preview.mjs` to scope
root-relative URLs to the project directory and add a noindex directive.

To reproduce from the repository root with Node 22 and pnpm 9.14.4, run

```sh
pnpm install --frozen-lockfile
node apps/megameal/scripts/audit-timeline-interactions.mjs
SITE_URL=https://greg-aster.github.io SITE_BASE=/megameal/ pnpm build:megameal
SITE_BASE=/megameal/ node scripts/prepare-timeline-preview.mjs
```

Mount `apps/megameal/dist` at `/megameal/` for testing. Check the home page,
enter Timeline, take the helm, open a story, and try a password round trip.
Preview storage is separate from megameal.org.

## Architecture review at 687c2bc

- `src/pages/timeline.astro` uses `TimelinePageLayout.astro`, which filters the
  generated shared manifest for published entries. It mounts
  `TimelinePortalCarousel.svelte` as the full game. Article banners reuse the
  carousel in a different mode. Check both when changing shared behavior.
- Under `apps/megameal/src/components/timeline`, the carousel coordinates
  menus, input and story selection. `TimelinePortalCarouselScene.svelte`
  runs the scene. `timelineShipFlight.ts` handles movement,
  `timelineSpacetimeGraph.ts` maps worlds, and `timelineLevelMechanics.ts`
  and `timelineMultiverseModes.ts` implement encounters and missions.
  The separate `apps/game.megameal` application is outside this path.
- The manifest contains 38 published records. The carousel keeps the first
  occurrence of each slug before sorting by year and slug. That leaves 37
  unique entries. The store and reader versions of `first-contact-manual`
  share a slug, so only the store entry survives. Confirm the intended
  destination before changing record identity.
- `timelinePortalProgress.ts` saves visited slugs locally. Version 1 passwords
  use positions in the sorted list, with space for 56 records. Inserting an
  earlier record can silently change what an old password restores. Before
  reordering records, add a fixed password fixture and preserve a versioned
  mapping of positions to slugs.
