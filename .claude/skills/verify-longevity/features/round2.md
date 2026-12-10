# What this browser remembers, and getting around

The second round of fixes (`docs/redesign/ROUND2.md`). A reader who changes language stays on the same page with the same filters. The root address goes to the language they picked last. Phones get a topics tab and a topics overview page. Guesses and opened studies are remembered in this browser: answered guess cards show their result on any later visit, already-read studies read muted, the count line says how many, and "only unread" hides them. The saved page clears these records. Study pages and the quick look can be shared. A study page's column starts at the same left edge as every other page. The 404 page searches the home wall and guesses a mistyped study address.

## Sub-features

- `lang-keep`: opening the language menu points each language at the current path (the study in the quick look, if open) with `topic`, `direction`, `grade` and `ids`, without `q`.
- `lang-remember`: a click in the menu stores `healthy-lang`; the root page goes there first.
- `topics-page`: `/<lang>/topics/`, ten `.topic-card` blocks; the rail's 话题 heading links to it; phone tabs are 发现, 话题, 流行说法, 猜一猜, and 话题 lights on topic and full-list pages; trails go 首页 › 话题 › topic.
- `guess-memory`: `healthy-guesses` maps study ids to the direction picked, from walls and the quiz page; the head script answers those cards before the first paint; the quiz page asks unguessed questions first and says "猜过 N 题，猜对 M 题".
- `seen`: `healthy-seen` lists opened studies; `[data-seen]` cards read muted; `[data-seen-count]` and the `[data-unseen]` chip appear when any card on the wall was read; Back from the page cache marks again.
- `history-clear`: `[data-history]` on the saved page removes both records.
- `share`: `[data-share]` uses the share sheet on touch devices that have one, else copies the address and toasts 链接已复制.
- `notfound`: `[data-notfound-guess]` offers the closest study or topic slug; the search form goes to the home wall with `?q=`.

## How to get to it (user POV)

- Filter a wall, then change language from the menu.
- Tap 话题 in the phone tab bar.
- Guess on a home card, reload, open the quiz page.
- Open a study, come back to the wall, press 只看没看过的.
- On a study, press 分享.
- Mistype a study address.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Proof.** Run `journeys/round2.json`. It covers each sub-feature above, with a slow-4G CLS measure on a reload with an answered guess card.

## Gotchas

- Headless Chrome has no share sheet and a fine pointer, so `share` goes through the clipboard path; the touch path is not driven.
- Records persist across steps within one journey. Remove `healthy-seen` or `healthy-guesses` with a `read` step before asserting an empty state.
- `history.back()` in a `read` step returns through the page cache; wait for the mark rather than asserting at once.
