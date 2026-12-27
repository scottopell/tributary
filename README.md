# Tributary

A river valley you settle. Browser game, no build step, served by GitHub Pages from `main`.

Forked from the [Crick](https://github.com/scottopell/crick) lab prototype (its `gh-pages` branch at `52e93b4`),
which stays as it was. Saves live in the browser only, in their own store, separate from Crick's.

The site sits behind a CDN that caches scripts for 4 hours. When changing any script, bump every `?v=`
number in `index.html` and the `.js` files.
