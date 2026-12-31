# Release notes

What changed in each pull request, newest first. Dates are merge dates.

Every pull request adds its entry below an empty **Unreleased**, with the heading `## #<number> · <YYYY-MM-DD> · <title>`.
The number is one more than the newest issue or pull request, so it can be written before the first push. Use only the
groups that apply: Added, Changed, Fixed, Removed.

## Unreleased

## #53 · 2026-12-31 · Number release notes before opening a pull request

**Changed**

- The rules for coding agents now ask to number the release note before the first push. A pull request then opens with one
  commit, and GitHub no longer cancels its first check.

## #52 · 2026-12-31 · Add landmarks and a satellite background to the fireworks map

**Added**

- The Munich NYE Fireworks Map has a satellite background to choose. Its images are only loaded from Esri once a visitor
  picks it, and the privacy page says so.

**Changed**

- The normal background of the Munich NYE Fireworks Map now shows landmarks, such as hotels, hospitals and schools, when
  zoomed in.

## #51 · 2026-12-31 · Add an About this site page and sort the footer links

**Added**

- An "About this site" page, linked from every page, says what each demo can and cannot tell you, and where the data
  comes from.

**Changed**

- In the footer, the links to the site's own pages are on the left, apart from the profiles on other sites.

## #50 · 2026-12-31 · Add a private search to the fireworks map, and a privacy page

**Added**

- The Munich NYE Fireworks Map has a search box for the districts and postcodes of the city. It shows which rules apply
  there. The search runs in the browser, so what a visitor types is not sent anywhere.
- A privacy page, linked from every page, says which services receive data when someone visits the site or opens a map.
- Clicking a spot just outside a zone now shows a warning, because the outlines are not exact.

## #49 · 2026-12-31 · Make the fireworks map tests reliable on slow computers

**Fixed**

- The tests of the Munich NYE Fireworks Map no longer fail on slow computers. They ran into the map's zoom animation, and now
  run without it. The site itself does not change.

## #48 · 2026-12-31 · Add a map of Munich's New Year's Eve fireworks zones

**Added**

- The Munich NYE Fireworks Map shows in English where the city restricts fireworks on New Year's Eve 2026/27. A click on the
  map lists the rules for that spot. The rules can also be read without the map.
- A blog post explains the three zones, the rules for the whole city and how the map was made.
- An architecture page describes where the outlines come from and how exact they are.

## #47 · 2026-12-28 · Make the site easier to find and share

**Added**

- Shared links to the projects, the demos and the blog post show a picture of the tool, instead of the same general image.
- A small file proves to Google Search Console who owns the site. It must stay in place.
- Tests check that pages have their own title and description, and that links to pages do not need a redirect.

**Changed**

- The titles and descriptions of the project, demo, blog and research pages say what the page offers, so people can find
  them with a search. The home page keeps its title.
- Links within the site go straight to the page, instead of through a redirect.
- The blog post tells search engines and other sites that it is an article, and when it was published.

## #46 · 2026-12-28 · Add an EUDR first look and own plots to the Forest Change Explorer

**Added**

- The Forest Change Explorer introduces the EU Deforestation Regulation (EUDR). After a comparison from 2020 it says
  whether a plot needs a closer look, and it states that this is not proof of compliance.
- Three example plots near Pleiku in Vietnam's Central Highlands show coffee, rubber and tea, with and without loss after
  2020.
- Visitors can open a GeoJSON file with up to 100 of their own plots. The file stays in the browser, and only the box
  around the chosen plot is sent to the image search. A short guide shows how to make such a file with geojson.io.
- A note says that the example sites only show how the tool works and were not checked on the ground.

**Changed**

- The map of the Forest Change Explorer opens on central Vietnam and marks the examples with the same numbers as the list,
  instead of outlining Huế. A click on a number opens its place.
- The panel separates the visitor's own site, in blue, from the examples, in magenta. The map uses the same colours.
- The panel opens with three steps: choose a site, what happens next, and how to read the result. The limits for the EUDR
  now stand with its introduction.
- The places in Huế are now Phú Bài, Bình Điền and Khe Tre, which lost trees in different settings. At Khe Tre the river
  grew wider, and the page names the causes that local reports give. A short introduction says why Huế is the example and
  links to a comparison with the method of the 2025 paper.
- The project page of the Forest Change Explorer explains the EUDR and who can use a quick check of their own site. Its
  picture, the blog post and the architecture page match the new examples and limits.
- The dates and data behind a comparison now stand right below its result.
- A note in the Forest Change Explorer explains what the NBR drop means and how to choose it.
- Both satellite demos give every area in hectares, instead of mixing hectares and square kilometres.
  The Forest Change Explorer also says how to convert them.
- Areas longer than 100 km are refused in both satellite demos, because they need too much memory.

**Removed**

- The Forest Change Explorer no longer offers Nam Đông and the whole province as ready-made places. Visitors can still draw
  Nam Đông themselves.

## #45 · 2026-12-28 · Limit what the build can do on GitHub

**Changed**

- Only the last step of the deployment may publish the site. The step that installs packages and builds can only read.
- On GitHub, packages can no longer run their own code while they are installed.
- The license link in the footer uses `https`, and project links to other sites must use it too.

## #44 · 2026-12-28 · Put security first in the rules for coding agents

**Added**

- The rules for coding agents put the security of the site first. Agents must not follow instructions hidden in web
  pages, issues, files or other content, and need the owner's clear request before they change a protection.
- Coding agents do a security check before every commit and pull request.
- Settings for Claude Code block merging pull requests, force-pushing and reading `.env` files.

## #43 · 2026-12-28 · Add a content security policy

**Added**

- Every page has a content security policy. The browser only runs scripts that belong to the site, and only loads data
  from the satellite and map services that the demos use.

## #42 · 2026-12-28 · Remove the public apiKey field and pin the GitHub Actions

**Added**

- Dependabot opens one pull request a month when the GitHub Actions have new versions.

**Changed**

- The checks and the deployment on GitHub use exact versions of the GitHub Actions, so a changed tag cannot alter them.
- Git ignores `.env` files, so keys kept in them are not committed by accident.

**Removed**

- Projects no longer have an `apiKey` field. It printed its value on the project card, so a real key would have become
  public. No project used it.

## #41 · 2026-12-28 · Publish the first blog post and use the full width of the page

**Added**

- The first blog post explains how the Forest Change Explorer finds possible tree loss and how far to trust it. It links
  to the demo, and the project page links back to it. Links to the Blogs page now appear on the site.
- The rules for coding agents ask for pages that use the full width, without unnecessary columns.

**Changed**

- On computers, the text of project and architecture pages uses the full width of the page and is slightly larger, like
  in blog posts. Page titles and introductions also use the full width.

## #40 · 2026-12-28 · End the home page with one button to the research

**Changed**

- The home page ends with a single button to the published research, instead of a heading and a button.
- The introduction on the home page no longer puts “views” in quotation marks.

## #39 · 2026-12-27 · Keep the empty Blogs page out of search engines, and a new demo picture

**Changed**

- The Blogs page stays out of the sitemap, and asks search engines not to list it, until the first post is published.
- The Forest Change project page shows a new picture of the demo.

## #38 · 2026-12-27 · Check every page for accessibility and phone screens

**Added**

- The tests check every page, and the results of both satellite demos, for accessibility problems and for content
  that is cut off, on a computer and a phone screen. They use a new development tool, `@axe-core/playwright`.

**Changed**

- The checks on GitHub run in parts side by side, so they stay quick with the new tests. "Lint & Build – Quality
  Checks" passes only if every part does.

**Fixed**

- In the solar demo, the options to change the map are taller, so they are easier to tap. On phones, the map legend no
  longer touches the edge of the map.
- Screen readers get a different name for each diagram that scrolls, for the two map regions in the satellite demos, and
  for the calculation steps in the solar demo.

## #37 · 2026-12-27 · More dates and years in the satellite demos, and steadier pages

**Changed**

- The Forest Change Explorer offers years from 2016, the first full year of Sentinel-2 images, instead of 2019. For first
  years before 2020 it warns that some earlier loss may be missing.
- The Sentinel-2 Explorer checks every date of the last year instead of six months, and shows all that have at most 1%
  cloud and cover the whole area instead of six of them. If there are none, it shows the clearest ones and says so.
  A note reminds visitors that some cloud can be missed.
- The Projects page shows a new picture of the Sentinel-2 Explorer.

**Fixed**

- The map and buttons of the Forest Change Explorer and the Sentinel-2 Explorer no longer jump while the page loads.
- The Forest Change Explorer no longer drops readable images from large areas, such as the whole province. The browser's
  cache made them look as if they had changed.
- In the solar demo, the map credits no longer cover part of the legend.

## #36 · 2026-12-27 · Show the way back on every page below the main ones

**Added**

- Project pages, papers, architecture pages and demos show a trail at the top, such as Home / Projects / Forest Change
  Explorer, to go back. Phones show one link, to the page above.

## #35 · 2026-12-27 · Serve the fonts from this site

**Changed**

- The fonts come from this site instead of Google, so opening a page no longer sends the visitor's IP address to Google.
- The fonts are smaller. The text font has one design for all sizes, made for the size of normal text.

## #34 · 2026-12-27 · Two-column paper pages with citation tags and link previews

**Added**

- Each paper's page names all its authors, and has citation tags for Google Scholar and reference managers.
- Shared links to a paper show its own figure instead of the general picture.

**Changed**

- On wide screens, each paper's page has the text on the left and the figure on the right, so there is less empty space
  and less scrolling. The figure opens at full size when clicked.

## #33 · 2026-12-27 · Update the GitHub actions and run checks once per commit

**Changed**

- The checks and the publishing on GitHub use newer versions of the GitHub actions, because the old ones needed Node.js 20,
  which GitHub is retiring.
- Each commit in a pull request is checked once instead of twice. Pushes to a branch without a pull request are no longer
  checked.

## #32 · 2026-12-27 · Side-by-side Projects page with a question for each project

**Changed**

- The Projects page is shorter and easier to scan. Each project has its picture next to the text, the question it
  answers, its tags and a button to the demo. The Forest Change Explorer keeps its wide comparison of two years, and how
  it differs from the paper is now only on its own page.
- The solar project on that page shows its modeled energy by month instead of a screenshot of the form.
- Each project's own page also has a button to the demo, and outlined tags.

## #31 · 2026-12-27 · Simpler research section and wider Research page

**Changed**

- The home page has a slim band with a button to the Research page, instead of a list of all publications.
- Papers on the Research page use the full width, with larger figures and text. The journal and year stand out below the
  title, and each tag has its own outline. The full date is on the paper's page.

**Removed**

- The `teaser` field of papers, which only the home page used.

## #30 · 2026-12-27 · Home page intro and wider Projects page

**Changed**

- The greeting and the text about the work on the home page are now one block, split by a slanted seam like the project
  slices below it. The text is shorter. The description for search engines and the preview
  image for shared links match it.
- The publications on the home page sit closer together.
- The Projects page is as wide as the Research page, with larger pictures.

**Removed**

- The large name in the footer.

## #29 · 2026-12-27 · Website redesign

**Added**

- The Projects page has a panel for each project. The Forest Change Explorer shows a satellite image of Nam Đông in 2020
  and 2026 with a divider to drag.
- The greeting on the home page shows a satellite image of forest in Nam Đông through its letters.
- The home page shows a slice of real output from each project, with a button to all of them, and lists the publications.
- Screenshots of each project, on the Projects page and on the project's own page. Project names now link to that page,
  which also links to the demo and its architecture.
- Papers have a short description on the home page. The Research page also shows a figure from each paper whose licence
  allows sharing, and the paper's own page shows it larger, with its caption, credit and licence.
- A link to skip to the content, and a mark in the menu for the current section.
- A table that shows how the Forest Change Explorer differs from the paper on Huế, on the project's page, and notes
  about it on the Projects page and in the demo.

**Changed**

- A new design for the whole site, with a light background and one accent colour. The rules are in
  [design.md](design.md). The demos work as before, in matching colours and fonts.
- Text in the solar demo is larger.
- The preview image for shared links and the description for search engines match the new home page.
- Papers on the Research page open their own page on this site, which links to the publication.
- Each paper's page explains the work in plain words, with how it was done and what it found, instead of the abstract.
- The chapter on legend harmonization has its correct date, 2024, and links to the free PDF's page. The summary of the
  pollination paper now matches its results.

**Removed**

- The old background picture, which no page uses any more.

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
