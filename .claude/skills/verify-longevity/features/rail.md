# Collapse the side rail

On wide screens the side rail starts open. A button at its bottom, or the `[` key, collapses it to a 56 px column of icons, and the page gains the width (a 1280 px screen goes from three wall columns to four). Collapsed, resting the mouse on the rail for 150 ms, or tabbing into it, lays the full rail over the page without moving it; leaving, or Esc, folds it back. The button then reads 固定展开 and opens it for good. Each device remembers its choice.

## Sub-features

- `rail-toggle` flips the choice from the bottom-left button (`[data-rail-toggle]`, label `[data-rail-label]`) or `[`, and writes `localStorage['healthy-rail'] = 'collapsed'` or removes it.
- `rail-restore` applies a collapsed choice before the first paint (`html.rail-collapsed`, set by the head script), on every page.
- `rail-peek` opens the collapsed rail over the page (`.site-side[data-peek]`) on mouse or pen hover after 150 ms, or keyboard focus; never on touch.
- `rail-hold` keeps it open while the language menu inside is open.
- `rail-still` keeps every icon at the same x in all states, so opening over the page is no layout shift.
- `rail-phone` hides the rail and the button below 1024 px without touching the stored choice.
- `rail-nojs` leaves the rail open and the button out.

## How to get to it (user POV)

- On a screen at least 1024 px wide, choose 收起侧栏 at the bottom of the side rail, or press `[`.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Collapse.** At 1440, `{ "click": "[data-rail-toggle]" }`. `.site-side` is 56 px wide, `healthy-rail` is `collapsed` and the label reads 固定展开.
- **Restore.** Reload with `"slow": true` and measure. CLS is 0 and the rail is still 56 px.
- **Peek.** `{ "hover": ".site-rail a[href$='studies/']" }`, wait for `data-peek`. The rail is 240 px and `main` still starts at 56 px. `{ "hover": "main h1" }` folds it.
- **Keys.** `{ "press": "BracketLeft" }` toggles; typed into `#filter-q` it only types. Three Tabs from the top open the rail; Esc folds it.
- **Proof.** Run `journeys/rail.json`.

## Gotchas

- Hover needs a real pointer move; the step's `hover` sends `mouseMoved`. At width 390 touch emulation is on and hover never opens the rail, which is the intended behaviour.
- Label opacity fades over `--motion-quick`. Wait for `opacity === '1'` before asserting on it.
- The choice survives the run only within one journey: every journey starts on a fresh profile.
