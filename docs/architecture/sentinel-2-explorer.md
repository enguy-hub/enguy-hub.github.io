# Sentinel-2 Explorer

The visitor draws an area. The explorer finds clear satellite images of it from the last year, shows them in true
colour or as one of five spectral indices, and charts the index over time.

[Live demo](https://enguy-hub.github.io/demos/s2-explorer/) ·
[Project card](../../src/content/projects/s2-single.mdx)

## Overview

Everything runs in the browser. It reads only the parts of each image file that it needs, straight from Microsoft
Planetary Computer.

```mermaid
flowchart LR
  subgraph pc["Microsoft Planetary Computer"]
    stac["STAC search<br/>which images exist"]
    sas["Access tokens<br/>anonymous, short-lived"]
    cog[("Image files<br/>Cloud-Optimized GeoTIFF")]
  end

  subgraph browser["In the visitor's browser"]
    ui["Page controls<br/>explorer.ts"]
    cpu["Measurements<br/>cloud check, statistics"]
    gpu["Map imagery<br/>deck.gl on the GPU"]
    out["Map, filmstrip, chart,<br/>GeoJSON and CSV"]
    ui --> cpu --> out
    ui --> gpu --> out
  end

  basemap["OpenFreeMap<br/>background map"]

  stac --> ui
  sas --> ui
  cog -->|small pixel windows| cpu
  cog -->|visible tiles| gpu
  basemap --> out
```

There are two separate routes from image file to screen. The **GPU route** draws the map at full detail. The **CPU
route** reads a coarser grid for cloud checks, thumbnails and statistics. Both use the same index definitions, so the
map and the chart use the same formula.

## What happens when someone uses it

```mermaid
sequenceDiagram
  actor V as Visitor
  participant E as Explorer
  participant P as Planetary Computer

  V->>E: Draws an area (1 to 25,000 ha,<br/>at most 100 km long)
  E->>P: Search the last year
  P-->>E: Matching scenes
  Note over E: Keep the best scene per day
  E->>P: Read the cloud layer of every date
  P-->>E: Pixels over the area only
  Note over E: Keep usable dates, the clearest for the filmstrip
  par Map
    E->>P: Read tiles for the newest one in the filmstrip
    P-->>E: True colour or index bands
  and Chart
    E->>P: Read index bands for every usable date
    P-->>E: Pixels over the area only
  end
  E-->>V: Map, filmstrip and chart
```

Changing the area cancels the work still running for the old one.

### How dates are chosen

```mermaid
flowchart TB
  all["All scenes in one year"] --> day["Best scene per day<br/>overlap, then least cloud"]
  day --> foot["Drop footprints that<br/>miss too much of the area"]
  foot --> scl["Check cloud and shadow<br/>over the drawn area"]
  scl --> usable["Usable dates<br/>95% or more covered,<br/>20% or less hidden"]
  usable --> chart["All of them: chart"]
  usable --> strip["Those with at most 1% cloud<br/>and 100% covered: filmstrip"]
```

The limit is 1% and not zero because bright ground is often mistaken for a little cloud. If no date meets it, the
filmstrip shows up to six of the clearest dates, spread over the year. If no date meets the limits for usable dates,
those are relaxed. The page says so in both cases.

## Where things are

```mermaid
flowchart TB
  page["s2-explorer.astro<br/>markup"] --> explorer["explorer.ts<br/>controls and state"]
  explorer --> analysis["analysis.ts<br/>cloud check, date choice, statistics"]
  explorer --> output["chart.ts, download.ts<br/>chart and exports"]
  explorer --> indices
  analysis --> stac["stac.ts<br/>scene search"]
  analysis --> raster["raster.ts<br/>tokens and pixel reads"]
  analysis --> indices["indices.ts<br/>index definitions"]
  analysis --> geo["geo.ts<br/>area to pixel grid"]
```

This shows the main links; `explorer.ts` also calls `stac.ts`, `raster.ts` and `geo.ts` directly. `map.ts` (basemap),
`drawing.ts` (area drawing) and `messages.ts` (status and errors) are shared with the [Forest Change Explorer](forest-change-explorer.md),
as are `stac.ts`, `raster.ts` and `geo.ts`.

| To change | Open |
| --- | --- |
| An index, its colours or its range | [`indices.ts`](../../src/lib/s2/indices.ts) |
| Cloud and coverage limits, number of dates | [`analysis.ts`](../../src/lib/s2/analysis.ts) |
| Search period, area limits, sample area | [`explorer.ts`](../../src/lib/s2/explorer.ts) |
| Page text and layout | [`s2-explorer.astro`](../../src/pages/demos/s2-explorer.astro), [`s2-explorer.css`](../../src/styles/s2-explorer.css) |

### The five indices

Each one is `(plus - minus) / (plus + minus)`:

| Index | Plus | Minus | Shows |
| --- | --- | --- | --- |
| NDVI | B08 | B04 | Green vegetation |
| NDRE | B8A | B05 | Chlorophyll in dense vegetation |
| NDMI | B8A | B11 | Water in vegetation |
| NDWI | B03 | B08 | Open water |
| BSI | B11 + B04 | B08 + B02 | Bare soil |

## Design decisions

- **No server.** Planetary Computer allows anonymous access from the browser, so static hosting is enough.
- **Check cloud over the drawn area.** A scene can be mostly cloudy and still be clear where it matters, or the reverse.
- **One definition per index.** `indices.ts` produces both the GPU shader and the CPU calculation, so they cannot drift
  apart.
- **Correct for the 2022 format change.** Images from processing baseline 04.00 onwards store values shifted by 1000,
  which is removed before calculating.
- **Patched libraries.** Some bands store 15 bits per pixel, which the image libraries do not support. The fixes are in
  [`patches/`](../../patches) and are applied on `npm install`. Check them whenever `@developmentseed` packages are
  upgraded.
- **Tokens renew themselves.** The visible image reloads with a new token about five minutes before the old one expires.

## Known limits

- Each date uses a single scene, so an area across a tile edge may be only partly covered.
- Cloud is removed from the statistics but not hidden on the map.
- The cloud layer is an automatic classification. It can miss cloud, so a date marked 0% may still show some, and
  the page says so. It can also mistake bright ground for cloud, which can keep a clear date out of the filmstrip.
- The filmstrip ignores cloud shadow. The scene details show how much there is.
- Large areas are measured on a coarser grid (20 to 160 m pixels) to keep downloads small.
- It depends on Planetary Computer and OpenFreeMap being available.
