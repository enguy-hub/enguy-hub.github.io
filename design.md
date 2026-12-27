# Design: Hien

The look of the whole site. Change it on purpose, and in one place: [src/styles/tokens.css](src/styles/tokens.css).

## System

- Theme: Almanac, from the Hallmark design skill. It looks like a reference book: slate paper, dark ink, tables and figures.
- Hanken Grotesk for headings, menus and buttons. Newsreader for text. IBM Plex Mono for figures, dates and code only.
  The font files are in `src/assets/fonts` and set up in `src/styles/fonts.css`. Do not load fonts from another site.
- One accent, a deep magenta. Use it for the main button, link underlines and the figure that matters. Keep it small.
- Square corners and thin rules. No shadows, gradients or boxes inside boxes.
- The header is dark because the logo has white strokes.
- Labels are in sentence case. No small label above a heading, except the trail back to the pages above (`Breadcrumbs`).

## Pages

- `tokens.css` holds the colours, sizes and spacing, `base.css` the defaults, and `global.css` the pages.
- Lists of papers and posts, and each project on the Projects page, sit on the pale sheet (`.sheet`). The home page
  only links to the Research page, from a teal band (`.band-teal`). The teal comes from the logo.
- On the Research page, the year sits on a teal block next to the journal, and each tag has a thin outline.
- On the Projects page, each project has its question below the title, a picture next to the text and a solid button to
  the demo. The Forest Change Explorer comes first, with its picture across the whole panel.
- The home page opens with one block: the greeting on the paper and the text about the work on teal. The seam between
  them has the slant of the project slices.
- The slanted slices (`.strip`) on the home page show real output of each project. New slices need real output too.
- The greeting on the home page has a satellite image in its letters. Use a dark image, so the letters stay readable.
- Screenshots come from the real demos. Do not draw or retouch them.
- Figures from papers are shown whole, never cropped, with their credit and licence on the paper's page. Link previews show
  the whole figure too, on the colour of the sheet.
- A paper's page has two columns on wide screens: the text at a comfortable line length and the figure beside it. Phones
  get one column, with the figure first.

## Demos

- The solar demo uses the site's light colours. Its four extra colours say what a figure is: modeled, reported, claimed
  or mapped.
- The two satellite explorers fill the screen and stay dark, so the imagery stands out. Their colours are at the top of
  `s2-explorer.css`. The chart in `src/lib/s2/chart.ts` and the diagrams on the architecture pages need the same colours
  as hex values.
