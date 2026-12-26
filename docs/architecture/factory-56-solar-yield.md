# Factory 56 Solar Yield Explorer

Estimates what a rooftop solar system at Mercedes-Benz Factory 56 might produce, using weather from 2014 to 2023. The
visitor chooses the system size, panel tilt and direction.

[Live demo](https://enguy-hub.github.io/demos/factory-56-solar-yield/) ·
[Project card](../../src/content/projects/factory-56-solar-yield.mdx)

## Overview

The solar model runs once, offline. The published page only reads its results.

```mermaid
flowchart TB
  subgraph offline["Before publishing: Python, run by hand"]
    weather["Open-Meteo<br/>hourly ERA5 weather, 2014-2023"]
    osm["OpenStreetMap<br/>works-area outline"]
    emas["Mercedes-Benz EMAS report<br/>figures typed into the code"]
    model["pvlib solar model<br/>61 tilts x 3 directions"]
    generator["Data generator"]
    weather --> model --> generator
    osm --> generator
    emas --> generator
  end

  json[("demo-data.json<br/>183 scenarios, 131 kB")]

  subgraph browser["In the visitor's browser"]
    page["Astro page and TypeScript<br/>look up, scale, draw"]
    maplibre["MapLibre map"]
    tiles["Esri and OpenStreetMap tiles"]
    page --> maplibre
    tiles --> maplibre
  end

  generator --> json --> page
```

The Python generator is **not in this repository**. It is kept in a separate project, and only its output is committed
here.

### How the model works

For each hour of the ten years, for a system of 1 kWp:

```mermaid
flowchart LR
  a["Sunlight and<br/>sun position"] --> b["Light reaching<br/>the tilted panel"]
  b --> c["Panel<br/>temperature"]
  c --> d["DC power"]
  d --> e["AC power after<br/>10% losses and a<br/>96% inverter"]
  e --> f["Yearly mean and range,<br/>monthly means"]
```

## What happens when someone uses it

```mermaid
flowchart TB
  load["Page loads"] --> fetch["Fetch demo-data.json"]
  fetch --> check{"Expected<br/>format?"}
  check -->|no| error["Show an error"]
  check -->|yes| ready["Draw outline and site figures,<br/>show the default scenario"]
  ready --> change{"Visitor changes"}
  change -->|"tilt or direction, then runs the estimate"| lookup["Look up scenario<br/>by tilt:direction"]
  change -->|"system size"| scale["Keep the same scenario"]
  lookup --> result["yield x size / 1000 = MWh per year<br/>Redraw figures and monthly chart"]
  scale --> result
```

Output grows in direct proportion to system size, so size never needs its own scenario. For example, the key `20:0`
means 20° tilt facing south. Directions are `-90` for east, `0` for south and `90` for west.

## Where things are

| Path | Contents |
| --- | --- |
| [`factory-56-solar-yield.astro`](../../src/pages/demos/factory-56-solar-yield.astro) | Page content, inside the site's shared layout |
| [`solar-yield.css`](../../src/styles/solar-yield.css) | Styles, all limited to this page's content |
| [`app.ts`](../../src/lib/solar/app.ts) | Reads the controls and writes the results |
| [`data.ts`](../../src/lib/solar/data.ts) | Loads the data file and checks its format |
| [`chart.ts`](../../src/lib/solar/chart.ts) | Monthly bar chart |
| [`map.ts`](../../src/lib/solar/map.ts) | Map layers, pin and popups, on the base map shared with the satellite tools |
| [`demo-data.json`](../../public/demos/factory-56-solar-yield/data/demo-data.json) | Generated results; do not edit by hand |

The main parts of `demo-data.json`:

| Key | Contents |
| --- | --- |
| `scenarios` | Yearly mean, yearly range and 12 monthly means per kWp, for each `tilt:direction` |
| `site_report` | Published energy figures for the whole Sindelfingen site, 2020 to 2024 |
| `boundary` | Site outline as GeoJSON |
| `weather` | Source, years, grid point and data coverage |
| `schema_version` | The page only accepts version `1` |

## Design decisions

- **Calculate in advance.** There are only 183 combinations and the weather period is fixed, so a small file replaces a
  Python server.
- **The data file stays in `public/`.** A new run of the generator only has to replace that one file. The page itself is
  maintained here, not in the generator project.
- **The map loads separately.** The estimates still work if the map cannot start.
- **Model and reported figures stay separate.** The published totals cover the whole site, so they give a sense of scale
  and do not check the model.

## Known limits

- The exact capacity, tilt and shading of the real roof are not published, so results are scenarios, not measurements.
- The outline is community-mapped, and the pin marks the wider site rather than the Factory 56 roof.
- New weather years need a rerun of the Python generator and a new commit of the JSON file.
- The map needs WebGL2, and its background needs the tile providers to be reachable.
