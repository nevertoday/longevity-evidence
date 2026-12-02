# Browse by topic

A reader starts on a language home page, picks one of ten everyday topics, opens a study card from that topic, and can step back to the topic through the breadcrumb. The home page also opens with a search box, and its two study lists show six cards at a time.

## Sub-features

- `browse-home` shows a heading, a search box and ten topic buttons.
- `browse-topic` opens a topic page titled by a reader's question, listing that topic's study cards.
- `browse-study` opens a study from its card.
- `browse-crumb` returns from a study to its topic through the breadcrumb.
- `browse-search` sends the home search to the studies page, already filtered.
- `browse-pager` shows six cards per home list, and 换一批 brings the next six. Without JS every card shows.

## How to get to it (user POV)

- Open `/zh/` (or any language home) and choose a topic button under the search box.
- Choose a study card on the topic page.
- On a study page, choose the topic name in the breadcrumb (`nav` labelled `位置` in Chinese).

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Home.** Open `/zh/`. Step `{ "go": "/zh/", "expectStatus": 200 }`. `document.querySelectorAll('.topic-chips a').length` is `10`.
- **Topic.** Choose the drinking button. Step `{ "click": ".topic-chips a[href$='/topics/drinking/']", "nav": true }`. The path is `/zh/topics/drinking/` and the title is `喝什么好？酒能喝吗？ · 活得更久`.
- **Study.** Choose the alcohol card. Step `{ "click": "a.study-card[href$='/studies/alcohol/']", "nav": true }`. The path is `/zh/studies/alcohol/`.
- **Breadcrumb.** Choose the topic in the breadcrumb. Step `{ "click": "nav[aria-label='位置'] a[href$='/topics/drinking/']", "nav": true }`. The path is `/zh/topics/drinking/` again.
- **Pager.** At width 390, `[aria-labelledby=helps] .card-grid > li:not([hidden])` counts 6. Click `[aria-labelledby=helps] [data-pager-next]`. Still 6 show, and the first card is now hidden.
- **Search.** Type `咖啡` into `#home-q` and press Enter. The page lands on `/zh/studies/?q=%E5%92%96%E5%95%A1`, `#filter-q` holds `咖啡`, and the count reads `显示 2 / 64 项`.
- **No JS.** Open `/zh/` with `"noScript": true`. All 15 helps cards show and `[data-pager-more]` stays hidden.
- **Proof.** Run `journeys/browse.json`. The evidence holds `05-home.png`, `10-topic-drinking.txt` (the topic's visible text), `16-topic-drinking.png` and `26-search-coffee.png`.

## Gotchas

- Links are relative (`../zh/topics/...`), so assert with `href$=` endings, never full hrefs.
- `#helps` is the section heading's id. Select the section with `[aria-labelledby=helps]`.
- The home page has no topic cards (`a.topic-card`). Only the 404 page has them.
- The breadcrumb's `aria-label` is translated: `位置` in Chinese and something else in every other language. Read it from the page before you write a selector for another language.
