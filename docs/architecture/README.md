# Project architecture

How each demo on this site is built: what runs where, where the data comes from, and why it was designed that way.

| Project | In one line | Data at runtime |
| --- | --- | --- |
| [Factory 56 Solar Yield Explorer](factory-56-solar-yield.md) | Solar results calculated in advance, then looked up in the browser | One bundled JSON file, plus map tiles |
| [Sentinel-2 Explorer](sentinel-2-explorer.md) | Satellite images searched, drawn and measured live in the browser | Microsoft Planetary Computer, plus map tiles |
| [Forest Change Explorer](forest-change-explorer.md) | Cloud-free images of two years, built and compared in the browser | Microsoft Planetary Computer, plus map tiles |
| [Munich NYE Fireworks Map](munich-nye-fireworks.md) | Three zones drawn from the city's orders, with their rules in English | Map tiles only |

## What they share

All of them are static: GitHub Pages only serves files, and no server of ours runs behind them.

```mermaid
flowchart LR
  subgraph repo["This repository"]
    cards["Project cards<br/>src/content/projects"]
    f56["Factory 56<br/>src/pages/demos + src/lib/solar"]
    s2["Sentinel-2 Explorer<br/>src/pages/demos + src/lib/s2"]
    forest["Forest Change Explorer<br/>src/pages/demos + src/lib/forest"]
    fireworks["Munich NYE Fireworks Map<br/>src/pages/demos + src/lib/fireworks"]
  end
  build["GitHub Actions<br/>lint, then Astro build"]
  pages["GitHub Pages"]
  visitor["Visitor's browser"]

  cards --> build
  f56 -->|bundled| build
  s2 -->|bundled| build
  forest -->|bundled| build
  fireworks -->|bundled| build
  build -->|push to main| pages --> visitor
```

They differ in when the heavy work happens. Factory 56 and the Munich NYE Fireworks Map do it
once, before publishing, because their inputs are fixed.
The two satellite tools do it on every visit, because the visitor chooses the area. They share the code in `src/lib/s2` for
searching images, opening them and drawing on the map. Factory 56 and the Munich NYE Fireworks Map use the same
base map code.

## Adding a project

Create `docs/architecture/<project>.md`, add a row to the table above, and set
`architecture: "<project>"` in the project's file in `src/content/projects` so its card links to the page. Cover:

1. **Overview:** a diagram of the parts and the data between them.
2. **What happens when someone uses it:** a diagram of the main flow.
3. **Where things are:** the files to open first.
4. **Design decisions:** what was chosen and why.
5. **Known limits.**

Diagrams are [Mermaid](https://mermaid.js.org/) code blocks. GitHub and this site both draw them. Update them in the
same change as the code they describe.
