# Munich NYE Fireworks Map

Shows in English where Munich restricts fireworks on New Year's Eve 2026/27, and what each zone bans.

[Live demo](https://enguy-hub.github.io/demos/munich-nye-fireworks/) ·
[Project card](../../src/content/projects/munich-nye-fireworks.mdx)

## Overview

The zones were drawn once, by hand, and are part of the page. Only the background map is loaded from another site.

```mermaid
flowchart TB
  subgraph offline["Before publishing, done once"]
    orders["City of Munich, Amtsblatt 34/2026<br/>three orders with maps"]
    osm["OpenStreetMap<br/>buildings and low-emission zone"]
    trace["Trace the old town and zoo zones,<br/>line them up with the buildings"]
    ring["Take the low-emission zone,<br/>remove thin spurs along roads"]
    orders --> trace
    osm --> trace
    osm --> ring
  end

  zones[("zones.json<br/>3 outlines")]
  rules["rules.ts<br/>what, when, fine"]

  subgraph browser["In the visitor's browser"]
    page["List of rules"]
    map["MapLibre map"]
    tiles["OpenFreeMap background"]
    tiles --> map
  end

  trace --> zones
  ring --> zones
  orders --> rules
  zones --> map
  rules --> map
  rules --> page
```

## What happens when someone uses it

```mermaid
flowchart TB
  load["Page loads with all rules as text"] --> start{"Map starts?"}
  start -->|no| text["Say so, the rules stay readable"]
  start -->|yes| draw["Draw zones and numbers,<br/>show the controls"]
  draw --> spot["Visitor clicks a spot"]
  spot --> find["Find the visible zones there"]
  find --> popup["Show the rules of each,<br/>or the general rules"]
```

## Where things are

| Path | Contents |
| --- | --- |
| [`munich-nye-fireworks.astro`](../../src/pages/demos/munich-nye-fireworks.astro) | Page content, general rules and limits |
| [`rules.ts`](../../src/lib/fireworks/rules.ts) | Name, colour, rules, times and fine of each zone |
| [`zones.json`](../../src/lib/fireworks/zones.json) | Outlines as GeoJSON |
| [`map.ts`](../../src/lib/fireworks/map.ts) | Layers, numbers and popups, on the base map shared with the other demos |
| [`app.ts`](../../src/lib/fireworks/app.ts) | Connects the list and the switches to the map |
| [`munich-nye-fireworks.css`](../../src/styles/munich-nye-fireworks.css) | Styles, all limited to this page's content |

## Design decisions

- **The orders are the source, not news reports.** Reports shorten the rules and differ in the details.
- **The rules are text on the page.** They can be read without the map, and by screen readers.
- **One list of rules.** The page and the popups both read `rules.ts`, so they cannot differ.
- **Zones overlap.** The old town lies inside the ring, so a click there shows both sets of rules.

## Known limits

- The outlines are redrawn, not official data. The old town and zoo maps matched the buildings in OpenStreetMap to within
  a few metres. The ring was compared with a city map at 1:50,000, where the lines were typically about 15 metres apart and
  up to about 70.
- The city's summary counts Viktualienmarkt as part of the old town zone, but the map in the order ends at its northern
  edge. The map follows the order, and the page tells visitors to avoid the whole market.
- The order does not say whether the Mittlerer Ring road itself is included.
- The rules are for one New Year's Eve. For another year, check the new orders, then update `rules.ts` and `zones.json`.
- The outline of the ring comes from OpenStreetMap and is available under the
  [Open Database License](https://www.openstreetmap.org/copyright).
