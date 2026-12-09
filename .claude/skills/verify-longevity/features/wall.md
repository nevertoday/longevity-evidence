# The card wall

Cards sit in columns that fill from the shortest (a masonry wall) while keeping their DOM order, so Tab and screen readers follow the server's order. Two columns on phones, three from 720 px of wall width, four from 1040 px. A guess card asks what a study found; choosing a direction opens its answer in place.

## Sub-features

- `wall-pack` sets each card's `grid-row-end: span N` in 4 px rows. An inline script after the wall packs it before the first paint; site.js packs again whenever a card changes size.
- `wall-order` never moves a card in the DOM.
- `wall-guess` answers a guess card in place (`data-result` right or wrong, the reveal opens, the right choice turns solid).
- `wall-filter` re-packs after a filter so the gaps close.
- `wall-nojs` is an ordinary grid; guess cards keep their answer behind a show-the-answer fold.

## How to get to it (user POV)

- Open `/zh/`, `/zh/studies/`, `/zh/myths/`, any topic page, or the related cards at the end of a study.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Columns.** At width 1440 the wall's `gridTemplateColumns` has 4 tracks; at 390, 2.
- **No overlap.** No two visible cards' rectangles intersect, and no card starts more than 30 px below the one above it in its column.
- **Guess.** Click `[data-wall] > li[data-kind=guess] [data-choice=helps]`. The card has `data-result`, its `.tile__reveal` is open, and the wall still has no overlap.
- **Proof.** Run `journeys/wall.json`.

## Gotchas

- Card heights are only final once icons have their box. `.js i[data-xxd-icon]` reserves it before the kit hydrates them; a new icon size needs a rule there, or the chips rewrap and the page shifts.
- Container queries size the wall by `.wall-area`, not the viewport. The related wall on a study page has no `.wall-area` and sizes by the viewport.
