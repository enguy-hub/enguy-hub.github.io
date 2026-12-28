# Forest Change Explorer

The visitor picks an area and two years. The explorer builds one cloud-free image per year, shows them either side of a
divider, and marks where trees were possibly lost. It opens on central Vietnam, where the examples are marked. The numbers
on the map match the list, and a click on one opens it. Visitors can also open their own plots and take a first look at them for the EU Deforestation Regulation (EUDR).

[Live demo](https://enguy-hub.github.io/demos/forest-change/) ·
[Project card](../../src/content/projects/forest-change.mdx)

## Overview

Everything runs in the browser, using data from Microsoft Planetary Computer.

```mermaid
flowchart LR
  subgraph pc["Microsoft Planetary Computer"]
    s2[("Sentinel-2 images")]
    wc[("ESA WorldCover<br/>tree-cover map")]
  end

  subgraph browser["In the visitor's browser"]
    area["Area: example, drawing<br/>or GeoJSON file"]
    before["Cloud-free image<br/>first year"]
    after["Cloud-free image<br/>second year"]
    change["Drop in NBR,<br/>on mapped trees only"]
    view["Two maps with a divider,<br/>hectares, EUDR finding, GeoTIFF"]
    area --> before
    area --> after
    before --> change
    after --> change
    before --> view
    after --> view
    change --> view
  end

  s2 --> before
  s2 --> after
  wc --> change
```

**NBR** (normalised burn ratio) is `(B8A - B12) / (B8A + B12)`. It is high for a healthy canopy and falls sharply when
trees are cut or burnt.

## How a cloud-free image is built

This runs once for each year.

```mermaid
flowchart TB
  search["Search one season of one year"] --> days["Group images by day,<br/>joining neighbouring tiles"]
  days --> rank["Shortlist 16 days that are<br/>likely clear and together<br/>cover the whole area"]
  rank --> mask["Read the cloud layer.<br/>Drop cloud, shadow and<br/>60 m around them"]
  mask --> pick["Pick up to 8 days that<br/>fill the most gaps"]
  pick --> read["Read B8A, B12 and<br/>true colour for those days"]
  read --> median["Median of the clear<br/>values at each pixel"]
```

The cloud layer is small and the bands are large, so checking cloud first avoids downloading images that would not be
used.

## How loss is found

```mermaid
flowchart TB
  drop["NBR first year - NBR second year"] --> trees{"Trees on the<br/>WorldCover map?"}
  trees -->|no| ignore["Ignored"]
  trees -->|yes| big{"Drop at least the<br/>chosen threshold?"}
  big -->|no| ignore
  big -->|yes| patch{"Patch of at<br/>least 0.5 ha?"}
  patch -->|no| ignore
  patch -->|yes| loss["Possible loss"]
```

Moving the threshold only repeats this part, so it is instant.

## The EUDR first look

The EUDR asks that products do not come from land deforested after 31 December 2020. The explorer adds a finding
to every result. It only judges a comparison that starts in 2020:

```mermaid
flowchart TB
  year{"First year<br/>is 2020?"} -->|no| none["Not checked"]
  year -->|yes| loss{"Possible loss<br/>found?"}
  loss -->|yes| look["Needs a closer look"]
  loss -->|no| trees{"Trees on the<br/>2020 map?"}
  trees -->|no| empty["No trees on the 2020 map"]
  trees -->|yes| clear{"At most 5% hidden and<br/>pixels of 40 m or less?"}
  clear -->|no| unclear["Not clear enough to say"]
  clear -->|yes| good["No tree loss found"]
```

It never says that a plot complies. Images cannot show why trees were lost, how the land is used or whether production was
legal. The 2020 image also shows February to August by default, so trees cut later in 2020 count as loss although they
fell before the cut-off date.

The three example plots near Pleiku were chosen in December 2026 from the explorer's own results. They follow no property
lines and were not checked on the ground.

- **A coffee area** in Ia Grai, a district with about 18,000 ha of coffee. What grows on this plot is not confirmed.
- **A rubber estate**, partly cut, mapped as [rubber](https://www.openstreetmap.org/way/776265698) in OpenStreetMap.
- **The Biển Hồ tea estate**, mapped as [tea](https://www.openstreetmap.org/way/354297259) in OpenStreetMap. The EUDR does not
  cover tea.

The [Commission](https://green-forum.ec.europa.eu/nature-and-biodiversity/deforestation-regulation-implementation_en) counts
rubber as an agricultural plantation, which is not forest. The explorer cannot tell crops from forest, so the page says that
cutting rubber or coffee is not deforestation by itself.

## Places in Huế

The three places were chosen in December 2026 because they lost many trees from 2020 to 2026, each in a different setting: a
bare site beside the Phú Bài industrial zone, plantation hills around Bình Điền and a wider river at Khe Tre. The whole
province was not searched. They range from 41 ha of trees at Khe Tre to about 10,000 ha around Bình Điền.

- The outline of Khe Tre follows the river by eye, so that plantation harvests nearby are not counted. Some other loss may
  remain.
- The years are fixed at 2020 and 2026, because the descriptions depend on them.
- The explorer cannot tell why a bank eroded. The page quotes two news reports that name different causes: dam releases with
  high reservoir water, and sediment in the river. Neither is a scientific study.

## Numbers and colours on the map

Examples are magenta and the visitor's own areas are blue, on the map and in the panel. Numbers that would overlap move apart
and point to their place with a line, so all six can be read from the start.

## Plots from a file

The format is GeoJSON. The browser reads it without an extra library, and the
[EUDR Information System](https://eudr.webcloud.ec.europa.eu/tracesnt/help/eudr-documentation/operator/geojson-description.html)
uses it too. Shapefiles and GeoPackages would need a library of their own. Visitors without a file find a short guide to
geojson.io in the panel. It is only a link, and its steps were checked in December 2026.

- A file may be 5 MB and hold 100 plots, each from 1 to 40,000 ha and at most 100 km long. Holes are respected, and each part
  of a multipolygon becomes its own plot. Points and other shapes are left out, and the page says so.
- Each plot is only analysed when the visitor chooses it, so a long list costs no downloads.
- The file never leaves the browser. The image search gets the box around the chosen plot, not its outline. This also
  keeps the request small for outlines with thousands of corners.
- The file is untrusted: its structure is checked, and names are shown as text.

## Where things are

| To change | Open |
| --- | --- |
| Cloud rules, number of dates, median | [`composite.ts`](../../src/lib/forest/composite.ts) |
| Tree mask, patch size, loss rule | [`change.ts`](../../src/lib/forest/change.ts) |
| EUDR finding | [`eudr.ts`](../../src/lib/forest/eudr.ts) |
| Reading plots from a file | [`plots.ts`](../../src/lib/forest/plots.ts) |
| Numbers on the map | [`markers.ts`](../../src/lib/forest/markers.ts) |
| Places and EUDR examples | [`places.ts`](../../src/lib/forest/places.ts) |
| Seasons, years, area limit, colours, controls | [`app.ts`](../../src/lib/forest/app.ts) |
| Reading images across map zones | [`warp.ts`](../../src/lib/forest/warp.ts) |
| GeoTIFF export | [`geotiff.ts`](../../src/lib/forest/geotiff.ts) |
| Page text and layout | [`forest-change.astro`](../../src/pages/demos/forest-change.astro), [`forest-change.css`](../../src/styles/forest-change.css) |

Image search, access tokens, drawing and messages come from [`src/lib/s2`](../../src/lib/s2), shared with the
[Sentinel-2 Explorer](sentinel-2-explorer.md).

## Design decisions

- **Median of many dates.** Central Vietnam is often cloudy, so one clear image of a whole area is rare. A median also
  ignores the odd cloud that the cloud layer missed.
- **The same season in both years.** Otherwise normal seasonal change would look like loss. The default, February to
  August, avoids Huế's rainy season.
- **Join tiles and map zones.** Huế lies across 108°E, where two UTM zones meet. Every image is read onto one common grid.
- **Years from 2016.** Sentinel-2 images begin in June 2015, but only a few exist for that year.
- **Pixel size follows the area.** Up to about 13 km across uses 20 m pixels. Larger areas use 40 to 160 m, which
  keeps them quick to load.
- **Two stacked maps.** The upper one shows the second year and is clipped at the divider.

## Not the method of the paper

The idea follows from the author's paper on [forest dynamics in Huế](../../src/content/papers/erl-2025.mdx), but the
method does not. The paper applies CCDC-SMA to Landsat time series from 1988 to 2022. This tool compares two cloud-free
Sentinel-2 images, so its figures should not be compared with the paper's. The project page shows the differences
in a table: [`MethodCompare.astro`](../../src/components/MethodCompare.astro).

## How far to trust it

Checked in December 2026 on two areas in Huế (Nam Đông and Bình Điền, about 14,500 ha each) for 2020 to 2024, with a
threshold of 0.25, against the
[Global Forest Change](https://storage.googleapis.com/earthenginepartners-hansen/GFC-2024-v1.12/download.html) map:

- **94% and 98%** of the loss found was on land that Global Forest Change also marks as lost at some point since 2001.
  Among all trees compared, the figures were 48% and 72%.
- Only **26% and 14%** was marked there as lost in 2020 to 2024. Global Forest Change stores one loss year per pixel, so
  land cut more than once, such as plantations, usually carries an earlier year.
- Most of what it marks as lost in 2020 to 2022 is **not** found here, probably because it had greened up again by 2024.

This is a comparison between two maps, not a check against field data.

The area also depends on which dates go into each image. During development, a different choice of 2024 dates moved the
Nam Đông result from 686 to 520 ha. Read the figures as estimates, and compare places or periods rather than relying on
a single number.

## Known limits

- Loss is not always deforestation: harvested plantations, fire, drought and landslides can look the same.
- Only the net change between the two years shows.
- WorldCover exists for 2020 and 2021 only, so trees planted later are not included. Trees lost before 2020 may be missing
  too, and the page says so when the first year is earlier.
- WorldCover counts plantations as trees.
- Loss smaller than 0.5 ha is left out, so small clearings on small plots go unnoticed.
- A plot of about 20 ha downloads about 20 MB, a large area 150 MB or more.
