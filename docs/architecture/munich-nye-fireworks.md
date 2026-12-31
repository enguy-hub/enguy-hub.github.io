# Munich NYE Fireworks Map

Shows in English where Munich restricts fireworks on New Year's Eve 2026/27, and what each zone bans.

[Live demo](https://enguy-hub.github.io/demos/munich-nye-fireworks/) ·
[Project card](../../src/content/projects/munich-nye-fireworks.mdx)

## Overview

The zones were drawn once, by hand, and are part of the page. The background map is loaded
from other sites: streets and landmarks from OpenFreeMap or, when the visitor chooses them, satellite images from Esri. The search for districts and postcodes runs in the browser.

```mermaid
flowchart TB
  subgraph offline["Before publishing, done once"]
    orders["City of Munich, Amtsblatt 34/2026<br/>three orders with maps"]
    osm["OpenStreetMap<br/>buildings, low-emission zone,<br/>districts, postcodes"]
    trace["Trace the old town and zoo zones,<br/>line them up with the buildings"]
    ring["Take the low-emission zone,<br/>remove thin spurs along roads"]
    codes["Cut the districts and postcode areas<br/>at the city limits,<br/>compare them with the zones"]
    orders --> trace
    osm --> trace
    osm --> ring
    osm --> codes
  end

  zones[("zones.json<br/>3 outlines")]
  places[("places.json<br/>25 districts, 75 postcode areas<br/>and their zones")]
  rules["rules.ts<br/>what, when, fine"]

  subgraph browser["In the visitor's browser"]
    page["List of rules"]
    map["MapLibre map"]
    tiles["Background: OpenFreeMap with landmarks,<br/>or Esri satellite images"]
    search["Search box"]
    search --> map
    tiles --> map
  end

  trace --> zones
  ring --> zones
  codes --> places
  places --> search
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

## What happens in a search

```mermaid
flowchart TB
  text["Visitor presses Search"] --> load["Load places.json, the first time"]
  load --> kind{"Contains five digits?"}
  kind -->|yes| code{"Munich postcode?"}
  kind -->|no| name{"Districts with this name?"}
  code -->|yes| part["Outline the area, show if all or part of it<br/>is in a zone"]
  code -->|no| none["Say that nothing was found"]
  name -->|one| part
  name -->|several| choose["Let the visitor choose"]
  name -->|none| none
  choose --> part
```

## Where things are

| Path | Contents |
| --- | --- |
| [`munich-nye-fireworks.astro`](../../src/pages/demos/munich-nye-fireworks.astro) | Page content, general rules and limits |
| [`rules.ts`](../../src/lib/fireworks/rules.ts) | Name, colour, rules, times and fine of each zone |
| [`zones.json`](../../src/lib/fireworks/zones.json) | Outlines as GeoJSON |
| [`map.ts`](../../src/lib/fireworks/map.ts) | Layers, numbers and popups, on the base map shared with the other demos |
| [`search.ts`](../../src/lib/fireworks/search.ts) | Which rules apply at a spot, and the search |
| [`places.json`](../../src/lib/fireworks/places.json) | Districts and postcode areas as GeoJSON, loaded with the first search |
| [`app.ts`](../../src/lib/fireworks/app.ts) | Connects the list, the switches and the search box to the map |
| [`munich-nye-fireworks.css`](../../src/styles/munich-nye-fireworks.css) | Styles, all limited to this page's content |

## Design decisions

- **The orders are the source, not news reports.** Reports shorten the rules and differ in the details.
- **The rules are text on the page.** They can be read without the map, and by screen readers.
- **One list of rules.** The page and the popups both read `rules.ts`, so they cannot differ.
- **What visitors type stays in the browser.** Where someone lives is personal data. An address search would need an
  outside service that receives it, so the search only knows districts and postcodes, from a file of the site.
- **Two backgrounds in one map style.** The satellite images are a hidden layer under the street names, and are only
  requested once the visitor chooses them. Landmarks are shown earlier than in the original style, and only with a name.
- **Zones overlap.** The old town lies inside the ring, so a click there shows both sets of rules.

## Known limits

- Landmarks come from OpenStreetMap and only appear when zoomed in. Some are missing, and some are out of date.
- The outlines are redrawn, not official data. The old town and zoo maps matched the buildings in OpenStreetMap to within
  a few metres. The ring was compared with a city map at 1:50,000, where the lines were typically about 15 metres apart and
  up to about 70.
- The city's summary counts Viktualienmarkt as part of the old town zone, but the map in the order ends at its northern
  edge. The map follows the order, and the page tells visitors to avoid the whole market.
- A district or postcode is often only partly in a zone. The page then asks the visitor to click their street.
- Streets, and quarters that are not in a district's name, such as Neuperlach, are not found.
- A spot just outside a zone gets a warning. The distance is `margin` in `rules.ts`. For the old town it reaches across
  Viktualienmarkt.
- The order does not say whether the Mittlerer Ring road itself is included.
- The rules are for one New Year's Eve. For another year, check the new orders, then update `rules.ts` and `zones.json`.
- The outlines of the ring, the districts and the postcodes come from OpenStreetMap and are available under the
  [Open Database License](https://www.openstreetmap.org/copyright).
