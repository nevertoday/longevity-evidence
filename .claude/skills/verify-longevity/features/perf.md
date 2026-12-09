# Speed and stability

Pages must not move after they appear, and the wall and quick look must respond within a frame or two on a mid-range phone. The budgets and why they are what they are live in `docs/redesign/PERF.md`; `npm run check` enforces the size budgets and this journey the runtime ones.

## Sub-features

- `perf-cls` keeps layout shift at 0.02 or less on home, a filtered wall and a study page, on slow 4G with a 4x slower CPU.
- `perf-pack` keeps every repack under 4 ms at 4x CPU, and the layout a change makes it flush (a filter, the kit's icons) under 50 ms.
- `perf-peek` opens a prefetched quick look within 100 ms at 4x CPU.
- `perf-dom` keeps a page under 2000 elements after icons hydrate.

## How to get to it (user POV)

- Load any page on a slow phone; use the filters and the quick look.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Measure.** `{ "go": "/zh/", "width": 390, "cpu": 4, "slow": true }` then `{ "measure": "home", "settle": 3000, "max": { "cls": 0.02, "dom": 2000, "repack": 4 } }`. The step fails with the numbers when any is over.
- **Proof.** Run `journeys/perf.json`. Each `measure` line in the log has cls, lcp, fcp, longTasks, longest, dom, bytes, firstPack, repack, layout and peek.

## Gotchas

- Without `slow`, a local page loads too fast for late scripts to shift anything; CLS reads 0 even for a page that shifts in the field. Measure CLS with `slow`.
- `firstPack` is the page's first style and layout, which the browser does before the first paint anyway. `layout` is what a later change left for the packer to flush; since UI Kit 59c975f1 the kit no longer forces layout itself, so its work shows up there. Judge packing by `repack`.
- `slow` turns the cache off; without it the second visit to a page reads `bytes` near zero because the assets are cached as immutable.
