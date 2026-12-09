# Keep my list

A reader saves studies to a list kept in this browser's localStorage (`healthy-saved`, a JSON array of study ids, newest first), opens the list from the bookmark icon in the side rail (the top bar on phones), removes studies with undo, and sends the list to someone as a link.

## Sub-features

- `saved-add` puts 加入我的清单 under a study's facts. Clicking it presses the button (`已在我的清单`), raises the count on the bookmark icon and shows a toast with 去看看. Clicking again removes it, with 撤销 in the toast.
- `saved-header` shows a bookmark icon on every page, always in place so nothing shifts, with the count badge (`[data-saved-badge]`) once the list has studies. The quick look's save button counts too. Its `aria-label` reads `我的清单：N`.
- `saved-page` at `/<lang>/saved/` shows the saved cards newest first, each with 移出清单. Removing moves focus to the next card's button, or to the empty state.
- `saved-share` copies `/<lang>/saved/?ids=a,b` to the clipboard.
- `saved-shared` opens such a link. It shows the named studies (unknown ids dropped), hides remove and share, and leaves the reader's own list alone until 存到我的清单 merges them in front without doubles.
- `saved-summary` counts the shown studies by what the research found (有益 2, 有害 1 …), using the site's direction tags. It is not advice: a treatment trial in patients also counts as helps.
- `saved-langs` uses the same ids on every language's page.
- `saved-none` keeps every part hidden without JS or storage, and the list page explains why.

## How to get to it (user POV)

- Open any study, choose 加入我的清单 under the tags.
- Choose the bookmark icon at the top right.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.
- Start from an empty list: `{ "read": "localStorage.removeItem('healthy-saved')" }` after the first `go`.

- **Save.** On `/zh/studies/coffee/` click `[data-save]`. `aria-pressed` is `true`, `[data-save-label]` reads `已在我的清单`, `[data-saved-badge]` reads `1`, and `.xxd-toast` reads `已加入我的清单` with `去看看`.
- **List.** Save walnuts too, click `[data-saved-link]`. The visible `[data-saved-list] > li` ids read `walnuts,coffee` and `[data-saved-count]` reads `2 项研究`.
- **Undo.** Click walnuts' `[data-unsave]`, then the toast's `撤销` (`.xxd-toast__action`). The order is `walnuts,coffee` again.
- **Shared.** Open `/zh/saved/?ids=eggs,coffee,no-such-study`. `[data-saved-from-text]` reads `这是别人分享给你的清单，共 2 项研究。` and storage is unchanged. `[data-saved-keep]` makes the list `eggs,walnuts,coffee` and drops the query.
- **Proof.** Run `journeys/saved.json` (52 steps). The evidence holds `09-coffee-saved.png`, `18-list-zh-390.png`, `29-shared-zh-390.png`, `35-list-en-1440.png`, `37-list-ar-390.png` and `45-empty-zh-390.png`.

## Gotchas

- localStorage survives across `go` steps in one run. Clear or set it with a `read` step before asserting counts.
- The clipboard is not granted in headless Chrome, so the journey checks the shared view by opening a link, not by copying one.
- The remove button sits inside `.saved-list__actions`. In the shared view that paragraph is hidden, so assert on its `display`, not the button's.
- The list page is noindex and not in the sitemap. `npm run check` lists it under "unindexed".
