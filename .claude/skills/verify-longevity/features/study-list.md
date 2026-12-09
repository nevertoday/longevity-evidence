# Find studies

Every wall (home, all studies, popular claims) has a filter dock: a search box, a strength menu, direction chips and, except on topic pages, topic chips that stay at the top of the screen while the wall scrolls. Each chip counts what it would show with the other filters as they are. The URL carries the filters so a filtered wall can be shared. Without JavaScript the dock is hidden and every card shows.

## Sub-features

- `list-search` filters by keyword typed in `#filter-q`. `/` anywhere on the page jumps to it; Esc in it clears it.
- `list-chips` filters by topic and direction with `button.xxd-chip[data-set][data-value]`, which write hidden inputs `topic` and `direction`. Pressing the chosen chip again goes back to all.
- `list-grade` filters by `#filter-grade`.
- `list-facets` shows on each chip (`[data-n]`) how many cards it would show; a chip that would show none is dimmed (`data-empty`), never removed.
- `list-count` updates `[data-filter-count]`, for example `显示 8 / 64 项`.
- `list-empty` shows `[data-filter-empty]` when nothing matches, with `list-loosen` buttons that drop one filter each.
- `list-reset` shows `[data-filter-reset]` only while a filter is set, and clears every filter and the URL query.
- `list-url` writes filters to the query string and restores them from a shared link.
- `list-nojs` hides the dock and the count and keeps all 64 cards visible.

## How to get to it (user POV)

- Choose `全部研究` in the rail or the tab bar, or open `/zh/studies/`.
- Open a shared link such as `/zh/studies/?topic=drinking&grade=B`.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Ready.** Step `{ "go": "/zh/studies/" }`. The count reads `显示 64 / 64 项`.
- **Topic.** Step `{ "click": "[data-set=topic][data-value=drinking]" }`. The count reads `显示 8 / 64 项`, every visible card has `data-topic="drinking"`, the query is `?topic=drinking`, the chip is `aria-pressed="true"` and each direction chip counts only drinking studies. Click it again and the query is empty.
- **Keyword.** Step `{ "type": "#filter-q", "text": "咖啡" }`. The coffee card is visible and the URL has `q=咖啡`.
- **No match.** Type `火山`. `[data-filter-empty]` is visible.
- **Reset.** Step `{ "click": "[data-filter-reset]" }`. The count returns to `64 / 64` and the query string is empty.
- **Shared link.** Step `{ "go": "/zh/studies/?topic=drinking&grade=B" }`. The hidden `topic` input holds `drinking`, `#filter-grade` holds `B`.
- **Loosen.** Open `/zh/studies/?topic=sleep&grade=A`. The buttons read `去掉「睡眠」，有 6 项研究` and `去掉「证据很强」，有 3 项研究`.
- **Keys.** `{ "press": "Slash" }` focuses `#filter-q` without typing a slash; Esc in the filled box clears it and the wall.
- **Proof.** Run `journeys/study-list.json`.

## Gotchas

- Keyword matching uses NFKC lowercase over each card's text plus its `data-search` text, and every word must match. `咖啡` also matches the tea study. Assert that coffee is present, not that it is the only match.
- An unknown value in a shared link, such as `?topic=nope`, is ignored.
- A hidden input's value is its default, so the form's own reset does not clear the chips; site.js clears them in a `setTimeout` after `reset`. Wait for the count before you assert.
- A wall opened with filters in the URL stays hidden until site.js has applied them and packed it, so no card jumps. Expect its first paint a little later than an unfiltered wall.
