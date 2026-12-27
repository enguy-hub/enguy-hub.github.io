# Release notes

What changed in each pull request, newest first. Dates are merge dates.

Every pull request adds its entry under **Unreleased**. Once the pull request has a number, turn that heading into
`## #<number> · <YYYY-MM-DD> · <title>` and leave a new, empty **Unreleased** above it. Use only the groups that apply:
Added, Changed, Fixed, Removed.

## Unreleased

## #28 · 2026-12-27 · Documentation corrections

**Fixed**

- Outdated text in the README, the rules for coding agents and the template blog post, such as the Astro version, how the
  site is deployed and a page that does not exist.

## #27 · 2026-12-27 · Security fixes in dependencies

**Fixed**

- The 16 remaining security issues in dependencies. `npm audit` now finds none. Four small packages inside Astro, the maps
  and the diagrams use fixed versions; the site looks and works the same.

## #26 · 2026-12-26 · Related blog posts fix

**Fixed**

- Linking a blog post to a project no longer breaks the build. The project page lists its published posts and leaves out drafts.

## #25 · 2026-12-26 · Astro 7

**Changed**

- Updated Astro from version 5 to 7, along with its React and MDX integrations. The site looks and works the same.
- Working on the site now needs Node.js 22.23.4 or newer.

## #24 · 2026-12-26 · Image classification paper fixes

**Fixed**

- The wildlife image classification paper shows its key points as a list, and its tag reads "artificial-intelligence".

## #23 · 2026-12-26 · Paper summaries and Machine Learning category

**Added**

- A short summary for each of the five papers, shown on the Research page and in search results and link previews.
- A "Machine Learning" category on the Research page, with the two camera trap papers that were under Ecology.

**Fixed**

- Missing spaces between words in the abstract of the legend harmonization paper.

**Removed**

- Empty "Key contributions" lists on the paper pages.

## #22 · 2026-12-26 · Browser tests and stronger CI

**Added**

- Browser tests for all three demos, the architecture diagrams and every link within the site. They use generated sample
  data, so an outage of the satellite service cannot fail them.
- CI also runs the type check and the browser tests.

**Changed**

- Deployment installs the exact package versions from the lockfile.

## #21 · 2026-12-26 · Link previews, sitemap and 404 page

**Added**

- Shared links show a title, description and preview image.
- A sitemap, a `robots.txt` file and a "Page not found" page.

**Changed**

- Pages without their own summary have a useful description for search engines. Paper pages name where the paper was published.

## #20 · 2026-12-26 · Dependency updates

**Changed**

- Updated Astro to 5.18, its React integration to version 4, and the build and lint tools. The site looks and works the
  same.
- CI and deployment use Node.js 24 instead of 20, which is no longer supported.

**Fixed**

- Known security issues in dependencies, down from 50 to 19 in `npm audit`. The rest need major upgrades or have no fix
  yet.

## #19 · 2026-12-26 · Site cleanup

**Changed**

- Links to the Blogs page are hidden until a post is published.

**Fixed**

- Finished projects no longer show an "API in progress" badge.

**Removed**

- `public/config.json`, which only held example addresses, and two unused images.

## #18 · 2026-12-26 · Factory 56 in Astro, release notes and agent rules

**Added**

- `release_note.md` (this file), and `AGENTS.md` with the rules for coding agents. `CLAUDE.md` points to the same rules.

**Changed**

- The Factory 56 demo is now an Astro page in the site's shared layout, with its code in `src/lib/solar`. It was a
  standalone HTML file.
- The Factory 56 map uses MapLibre instead of Leaflet, and the estimates still work if the map cannot start.
- Area drawing moved from `src/lib/s2/map.ts` to `src/lib/s2/drawing.ts`, so Factory 56 can share the base map without it.

## #17 · 2026-12-26 · New satellite demos and architecture pages

**Added**

- Sentinel-2 Explorer: search, view and measure satellite images live in the browser.
- Forest Change Explorer: build cloud-free images of two years and compare them. It replaces the Sentinel-2 mosaic
  project, and `/projects/s2-mosaic` redirects to it.
- Architecture pages for all three demos, in `docs/architecture` and on the site under `/architecture/`.
- Optional `architecture` and `order` fields for projects.
- Patches for two `@developmentseed` packages, applied by `patch-package` on install, to read 15-bit GeoTIFFs.

## #16 · 2026-12-25 · Factory 56 solar demo

**Added**

- Factory 56 Solar Yield Explorer: demo page, data file and project card.

**Removed**

- The Olympia Wanderers logo options page from #15.

## #15 · 2026-12-15 · Olympia Wanderers logo options

**Added**

- An unlisted page showing six logo options.

## #14 · 2025-11-19 · Home page wording

**Changed**

- The introduction now says "independent software and data engineer".

## #13 · 2025-11-17 · Environmental focus on the home page

**Changed**

- Rewrote the introduction around environmental, climate, earth observation and ecological data work.

## #12 · 2025-11-16 · Shorter home page introduction

**Changed**

- Shortened the introduction.

## #11 · 2025-11-16 · CI run names

**Changed**

- CI runs show whether a push or a pull request started them, and its title.

## #10 · 2025-11-16 · CI workflow name

**Changed**

- Gave the CI workflow a clearer name.

## #9 · 2025-11-16 · External links in new tabs

**Changed**

- External links in Markdown content and on the Research page open in a new tab.

## #8 · 2025-11-16 · CI workflow name

**Changed**

- Renamed the CI workflow.

## #7 · 2025-11-16 · Fuller README

**Changed**

- Expanded the README with setup, project layout, content, configuration and deployment sections.

## #6 · 2025-11-16 · CI workflow

**Added**

- A GitHub Actions workflow that lints and builds the site.

## #5 · 2025-11-16 · ISO dates

**Changed**

- Dates on the blog and research pages use `YYYY-MM-DD`.

## #4 · 2025-11-13 · Paper summaries

**Changed**

- The "Thematic legend harmonization for central Vietnam" paper moved to the Earth Observation category.

**Removed**

- Placeholder summaries on all five papers.

## #3 · 2025-11-13 · Paper text correction

**Fixed**

- Escaped a `<` in the text of the 2023 camera-trap monitoring paper (`rsec-2023.mdx`).

## #2 · 2025-11-13 · Paper text correction

**Changed**

- Edited one line of statistics in the same paper.

## #1 · 2025-11-13 · Research papers

**Added**

- Five research papers.

**Removed**

- The template paper.
