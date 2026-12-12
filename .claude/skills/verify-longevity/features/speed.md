# Fewer trips over the network

A reader far from Cloudflare's edge waits on the network, not the server: from China each request takes 0.7 to 1.7 s whatever it asks for (`docs/redesign/ROUND3.md`). So the site avoids trips. Every page names speculation rules in a `Speculation-Rules` response header, and Chrome or Edge fetches a link's page once the pointer has rested on it for about 200 ms, so the click opens a page already in hand. Back returns the same page from memory. Cards on the wall are left out, because their quick look fetches the study itself.

## Sub-features

- `speed-header`: every HTML response carries `Speculation-Rules: "/assets/speculation.json?v=<hash>"`, and the file is served as `application/speculationrules+json`.
- `speed-prefetch`: resting on an ordinary link, then clicking it, opens the prefetched page (`deliveryType` is `navigational-prefetch`).
- `speed-back`: Back restores the same document from the back/forward cache.
- `speed-cards`: a wall card's link (`[data-peek-link]`) is not prefetched.

## How to get to it (user POV)

- On a desktop, rest the pointer on the side rail's 话题 link, then click it. Press Back.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.
- Width 1440, because a phone has no hover.

- **Header.** `expect` a `fetch` of any page whose `speculation-rules` header matches the hashed rules URL.
- **Prefetch.** `hover` `.site-rail a[href$='/topics/']`, wait 600 ms, `click` it with `nav`, then `expect` `performance.getEntriesByType('navigation')[0].deliveryType === 'navigational-prefetch'`.
- **Back.** Mark the first page (`window.__before`), go back, and `expect` the mark is still there with navigation type `navigate`.
- **Cards.** Hover `[data-wall] a[data-peek-link]` for 800 ms, open its href, and `expect` the delivery type is not a prefetch.
- **Proof.** Run `journeys/speed.json`.

## Gotchas

- A speculative prefetch is not in the referring page's resource timing. Prove it on the page it opens, through `deliveryType`.
- `performance.getEntriesByType('back-forward-cache-restoration')` stays empty in headless Chrome even when the page was restored. A value set on `window` before leaving that is still there after Back is the reliable proof.
- Wrangler dev applies `_headers`, including the `Content-Type` override, so the local run matches production. In production Cloudflare's Speed Brain adds its own `conservative` rule only when the site sends none, so after this change production carries ours alone.
- Timing budgets in `perf.json` swing 2 to 3 times when the Mac is busy. `measure` records `loadPerCore` and says so in the error when it is over 1.
