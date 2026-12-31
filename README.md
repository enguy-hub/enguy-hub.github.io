# Hien Personal Website

Astro-powered personal hub that showcases projects, research, and writings. The site renders content-first pages, with interactive maps in the demos, and deploys straight to GitHub Pages.

## Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Getting Started](#getting-started)
4. [Project Layout](#project-layout)
5. [Writing Content](#writing-content)
6. [Configuration](#configuration)
7. [Tooling & Quality](#tooling--quality)
8. [Deployment](#deployment)
9. [Roadmap](#roadmap)
10. [Contributing](#contributing)
11. [License](#license)

## Features

- Content-first Astro site with MDX collections for projects, blog posts, and papers.
- React components (header, footer, integration badges, project cards) are rendered to plain HTML at build time. Only the demos and diagrams run code in the browser.
- Built-in linting for Astro, React/JSX, and MDX to keep the UI accessible and consistent.
- Link previews on every page, through `src/components/PageMeta.astro`, and a sitemap generated on each build. Pages with `noindex` stay out of it.
- Automated build & deploy to GitHub Pages via CI workflows.

## Tech Stack

- [Astro 7](https://astro.build/) for static-first rendering.
- [React 18](https://react.dev/) for shared components, rendered at build time.
- [MDX](https://mdxjs.com/) for content and documentation pages.
- [TypeScript](https://www.typescriptlang.org/) for typed content collections and utilities.
- GitHub Pages + GitHub Actions for delivery.

## Getting Started

### Prerequisites

- Node.js 24, the version CI uses (22.23.4 is the minimum).
- npm, which comes with Node.js.

### Installation

```bash
npm install
```

### Local development

```bash
npm run dev
```

- Starts Astro at `http://localhost:4321` with hot reload.
- Content files under `src/content/**` reload automatically.

### Useful scripts

| Command | Description |
| ------- | ----------- |
| `npm run dev` | Start the development server. |
| `npm run lint` | Run ESLint (Astro, React, MDX rules). |
| `npm run typecheck` | Check the TypeScript files. |
| `npm run build` | Generate the production-ready static site in `dist/`. |
| `npm run preview` | Serve the `dist/` output locally for smoke testing. |
| `npm test` | Test the built site in a browser. Run `npm run build` first. |

## Project Layout

```
src/
├─ assets/            # Project screenshots and paper figures, resized during the build, and the web fonts
├─ components/        # React and Astro components (Header, ProjectCard, YearCompare…)
├─ content.config.ts  # Typed content collections (projects, blogs, papers)
├─ content/
│  ├─ projects/*.mdx  # One MDX file per project
│  ├─ blogs/*.mdx     # Blog posts and notes
│  └─ papers/*.mdx    # Research publications
├─ layouts/           # Base layout wiring header/footer + global styles
├─ pages/             # Astro routes for Home, Projects, Blogs, Research, demos and architecture
└─ styles/            # Design tokens, base and global styles, and one file per demo
docs/
└─ architecture/      # How each demo is built, with diagrams
tests/                # Browser tests and the sample data they use
public/
├─ google….html       # Proves to Google Search Console who owns the site; keep it
├─ og/                # General preview image for shared links; papers and projects get their own from `src/pages/og`
└─ robots.txt         # Points search engines to the sitemap
```

See [docs/architecture](docs/architecture/README.md) for diagrams and design notes on each demo. The site publishes the same files under `/architecture/`.

## Writing Content

- **Projects**: add `src/content/projects/your-project.mdx`. Frontmatter enforces `title`, `summary`, `category`, `tags`, `status`, and optional `searchTitle` (title for search results and browser tabs), `question` (what the project answers, shown on the home and Projects pages), `heroImage` (a screenshot in `src/assets/projects`, also shown when someone shares the page), `liveUrl`, `architecture`, `order` (position on the Projects page, lowest first) and `relatedPosts` (file names of blog posts, without `.mdx`; drafts are not shown).
- **Blogs**: drop MDX files in `src/content/blogs`. Use `category` for grouping and `publishedAt` for sorting. Set `previewProject` to the file name of a project, without `.mdx`, to show its picture when someone shares the post. Set `draft: true` to keep a post hidden. Links to the Blogs page appear, and search engines may list it, once a post is published.
- **Papers**: add MDX entries in `src/content/papers`. Provide `title`, `summary`, `category`, `venue`, `publishedAt`, `authors` (in the order of the publication), and optional `doi`, `volume`, `issue`, `pages`, `link`, `figure` (an image in `src/assets/papers` with `alt`, `caption`, `credit`, `source`, `license` and `licenseUrl`; only use figures whose licence allows sharing). Use drafts for WIP.
- **Other sites**: the built pages may only load data from the hosts in `src/utils/contentSecurityPolicy.ts`. When a demo needs a new one, add it there and describe it in `src/pages/privacy.astro`. The dev server does not apply this, so check with `npm run build` and `npm run preview`.
- **About this site**: when you add or change a demo, update its limits and data sources in `src/pages/about.astro`.
- **Assets**: static files placed in `public/` are copied as-is and available under the same path at runtime.

## Configuration

- `.github/workflows/deploy.yml` builds and deploys `dist/` to GitHub Pages. It lints before building to fail fast.
- `.github/workflows/ci.yml` runs lint, type check, build and browser tests on every pull request to `main` and every push to `main`. The parts run side by side, and the check "Lint & Build – Quality Checks", which `main` requires, passes only if all of them do.

## Tooling & Quality

- ESLint configuration lives in `eslint.config.mjs` and covers Astro, JSX/TSX, and accessibility rules.
- Type safety is enforced through the [Astro content collections](https://docs.astro.build/en/guides/content-collections/) defined in `src/content.config.ts`.
- Browser tests in `tests/` use [Playwright](https://playwright.dev/). They open each demo and check its results, and check every link within the site. They also check every page for accessibility problems with [axe](https://github.com/dequelabs/axe-core), and that it fits computer and phone screens. Automatic checks find only some accessibility problems, so still try new features with a keyboard. The tests never use the internet: `tests/satellite.ts` stands in for the satellite archive.
- Install the test browser once with `npx playwright install --only-shell chromium`.
- Consider running `npm run lint` before every commit/push for immediate feedback.

## Deployment

1. Open a pull request to `main` and wait for its checks to pass.
2. Merge it. GitHub Actions (`.github/workflows/deploy.yml`) then builds and publishes the `dist/` folder to GitHub Pages.

To validate locally before merging, run:

```bash
npm run build
npm run preview
```

## Roadmap

- Connect project cards to live FastAPI endpoints.
- Add dedicated sub-sites per project (`project-x-web`) as they mature.
- Extend the content model with changelog entries and release notes.
- Incorporate automated visual regression tests once the design stabilizes.

## Contributing

1. Create a feature branch from `main`.
2. Make your changes and run `npm run lint`.
3. Commit with descriptive messages.
4. Open a pull request and ensure CI checks pass.

## License

Distributed under the [Creative Commons Attribution 3.0 Unported](LICENSE.txt) license. Feel free to adapt the site as long as you credit the original work.

The figures in `src/assets/papers` are not covered by it. Each keeps the licence of its paper, given in the paper's file in `src/content/papers`, and some do not allow changes or commercial use.

The fonts in `src/assets/fonts` are under the SIL Open Font License. The licence of each font is next to its files.
