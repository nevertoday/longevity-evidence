# Quick look

Choosing a card opens the study over the wall: its question, answer, tags, what to do, why, how big the difference is and what to watch for. The address bar takes the study's URL, so Back closes it, Forward reopens it, a reload lands on the full page and a copied link works. Previous and next walk the cards as the wall shows them now, skipping unanswered guesses. `读全文` opens the full study page, which has the same top part and then the detail.

## Sub-features

- `peek-open` fetches the study page, shows its `[data-peek]` part, and pushes the study URL.
- `peek-step` moves with the chevrons or the arrow keys (mirrored in Arabic), replacing the URL, and wraps round at the ends.
- `peek-prefetch` fetches a study when a reader points at, focuses or touches its card, and the neighbours of the one shown.
- `peek-save` adds the shown study to the reader's list; the rail's list icon shows the count.
- `peek-close` closes with Esc, the close button, a click outside, or Back, and returns focus to the card.
- `peek-sheet` is a bottom sheet on phones with the bar under the thumb.
- `peek-fallback` navigates to the study page if the fetch fails, and modifier clicks open the page as usual.

## How to get to it (user POV)

- Choose any card on a wall, or a related card at the end of a study.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Open.** At width 1440 on `/zh/`, click `[data-wall] > li[data-kind=study] .tile__link` and wait for `.peek[open] #peek-title` with no `aria-busy` on `[data-peek-body]`. The path is the card's study, `history.state.peek` is its id, and `[data-peek-pos]` reads `1 / <cards that are not guesses>`.
- **Step.** `{ "press": "ArrowRight" }` shows the second card; the path changes without adding history.
- **Save.** Click `.peek [data-save]`. It is pressed and `[data-saved-badge]` reads 1.
- **Close.** `{ "press": "Escape" }`. The path is `/zh/` and focus is on the card's link. `history.forward()` reopens it and `history.back()` closes it.
- **Proof.** Run `journeys/peek.json`.

## Gotchas

- Wait for `aria-busy` to go before asserting on the content; the dialog opens first and fills when the fetch resolves.
- `[data-peek-full]` has the study's absolute path; the content's links are made absolute when it is inserted.
