# DiamondFire: Veil of Sparks

Home of the Minecraft-based manga series: chapters, seasons and characters. Static site (GitHub Pages), no build step.

## S1E0 "Uninvited" (vertical-scroll manga)
- Reader: `episodes/s1e0/index.html` (`reader.js` + `reader.css`). Layout, shots and lettering all live in `episodes/s1e0/chapter.js`.
- Panels: `episodes/s1e0/panels/pNN.webp`, baked from the Three.js scene (`world.js`, `rig.js`, poses from `episode.js`) through the ink shader in `ink.js`
  (wobbling edge lines, normal-driven hatching: horizontal, +vertical, +diagonals, solid black; screentone dots; paper grain).
- Re-bake (dev only, not linked from the site): `node episodes/s1e0/bake-server.mjs`, then open
  `http://localhost:8123/episodes/s1e0/bake.html?save=http://localhost:8123` (`?only=p01,p02` for some panels, `?raw=1` for the plain render).
- Fonts: Bangers and Patrick Hand (SIL OFL), see `assets/fonts/CREDITS.md`.
