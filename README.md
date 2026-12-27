# Tributary

A river valley you settle. You found towns and draw roads; the river, the beavers and the seasons do the rest.
Browser game, no build step, served by GitHub Pages from `main`: https://scottopell.com/tributary/

Forked from the [Crick](https://github.com/scottopell/crick) lab prototype (its `gh-pages` branch at `52e93b4`),
which stays as it was. Saves live in the browser only, in their own store, separate from Crick's.

## How it plays

- **Fog.** You start with a small circle of known land where your settlers came up the river. Towns and roads
  push the dark back. You can only build on land you have seen.
- **Towns.** Tap dry ground to found one. It stands on a low mound. A town never dies; it shrinks to size 1.
- **Roads.** Drag from a town or from road already laid. Each town supports a length of road (36, plus 14 per
  size above 1); a cell of road over water is a bridge and costs 3. Digging takes road up.
- **Goods** come from the living valley, not from tiles:
  - fish: the river's real fish count, for any town or road within a few cells of water;
  - grain: meadow within 4 cells of a road (6 of a town), worth more where a flood has left silt in recent years;
  - timber: grown trees within the same reach. Towns fell what they use.
- **Growth.** A town of size `s` grows when it has fish for `s+1`, grain for `s-1` and timber for `s-2`
  (never less than none), so each good starts to matter one size later than the last. Short of what its current
  size needs, it slowly shrinks. Towns joined by road, or by water deep enough for boats and not cut by a
  beaver dam, share one supply and one need.
- **The river against you.** Standing water ruins a road; a deep fast flood can take a bridge. Dry stretches
  mend themselves in a couple of months. Where the river has taken the ground, tap the gap with Road to bridge it.
  With Road or Town in hand, ground that has flooded in recent years shows blue.
- **One thing at a time.** The advisor names the next step and tools appear as they are needed: Town, then Road,
  then (at size 3) Dig, Raise and Plant, then (at size 4) a second town and the charter.
- **The charter.** A town of size 5 and 20 salmon through in one autumn opens a new valley, upstream or downstream.
  Towns eat fish, so the two pull against each other.

## Code

`sim.js` is the river (no DOM, runs in Node). `life.js` is the animals, `folk.js` the towns and roads; both keep
plain data that travels in every snapshot. `render.js` draws the land, `fauna.js` draws animals, roads, towns
and fog. `main.js` is touch, the advisor, time and saving. `world.js` paints the land around the valleys.

The site sits behind a CDN that caches scripts for 4 hours. When changing any script, bump every `?v=`
number in `index.html` and the `.js` files.
