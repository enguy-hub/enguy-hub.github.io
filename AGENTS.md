# Rules for coding agents

This is a personal website: Astro 7, React 18 components, MDX content and TypeScript, published on GitHub Pages.
[README.md](README.md) covers setup, project layout and how to write content.

## Git and pull requests

- Work on a branch, never directly on `main`. Every push to `main` publishes the site.
- Commit, push, open or merge a pull request only when asked.
- Check `git status` before you start. Leave uncommitted work you did not make as it is.
- Keep each pull request to one topic, with a title that says what changed.

## Release notes

- Every pull request updates [release_note.md](release_note.md), in the format described at the top of that file.
- Write what changed for a visitor or maintainer, not a list of files or commits.
- Do not rewrite entries for merged pull requests, except to correct a mistake.

## Before you call a change done

- For code, content or configuration changes, run `npm run lint`, `npm run typecheck`,
  `npm run build` and then `npm test`. CI runs all four.
- When a demo gains or changes a feature, update its test in `tests/`. Tests must not use the internet.
- For visual changes, also look at the page with `npm run dev`, on a wide and a narrow screen.
- Say what you checked and what you did not.

## Code

- The site is static. Do not add anything that needs a server of ours at runtime.
- Never commit API keys or other secrets. Everything in this repository and on the site is public.
- Demo pages go in `src/pages/demos`, their code in `src/lib/<demo>` and their styles in `src/styles`.
- Reuse the shared map and satellite code in `src/lib/s2` before writing new versions.
- Fix lint errors instead of disabling the rule. The accessibility rules are strict on purpose.
- Ask before adding a dependency.
- `patches/` holds fixes for exact package versions. Before upgrading a patched package, check whether its patch is
  still needed.
- `overrides` in `package.json` replaces packages with known security issues inside Astro, deck.gl and Mermaid. When you
  upgrade one of these, remove its override if `npm audit` stays clean without it.
- Do not edit generated files: `dist/`, `.astro/` and
  `public/demos/factory-56-solar-yield/data/demo-data.json`.

## Page design

- Use the full width of the page. Titles, text, pictures and tables start at the left edge of the content and reach the
  right edge, without an empty strip beside them.
- Do not split a page into columns by default. Do it only when both sides have something to show, such as text beside a
  figure. Put headings above their text, not beside it.
- On phones, use one column.

## Content and docs

- Content fields are defined in `src/content.config.ts`. Update the README when you change them.
- When a demo changes, update its page in `docs/architecture`, diagrams included, in the same pull request. For a new
  demo, follow "Adding a project" in [docs/architecture/README.md](docs/architecture/README.md).
- When you move or rename a published page, add a redirect in `astro.config.mjs`.
- Do not invent facts, figures or sources about the author, papers or projects. Ask if something is missing.
- Write in plain, short sentences.
