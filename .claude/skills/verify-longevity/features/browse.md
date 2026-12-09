# Browse the site

Every page has the same frame: a side rail on wide screens with the five sections and the ten topics, and on phones a top bar plus a four-tab bar at the bottom. The home page is one wall of all 64 studies, mixing plain study cards, popular-claim cards and guess cards, with search and chips above it. A topic page opens with an overview of how its studies came out, then the topic's wall. Each card opens a quick look (see `peek.md`), whose "read it all" leads to the full study; the study's breadcrumb leads back to its topic.

## Sub-features

- `browse-rail` lists 5 sections and 10 topics with counts, marks the current page with `aria-current="page"`, and on a study page marks the study's topic with `data-within`.
- `browse-tabs` replaces the rail below 1024 px with a fixed bar of the first four sections.
- `browse-home` shows a heading, the filter dock and one wall of all 64 studies, of three kinds (`data-kind` study, myth, guess).
- `browse-topic` opens a topic page with its overview (`section[aria-labelledby=overview]`: split by direction, a bar, the strongest study, a link to the topic's popular claims) and its wall.
- `browse-study` opens a study from its card, through the quick look.
- `browse-crumb` returns from a study to its topic through the breadcrumb.
- `browse-search` filters the home wall in place and keeps the query in the URL.
- `browse-nojs` shows every card and hides the dock when scripts are off.

## How to get to it (user POV)

- Open `/zh/` and choose a topic in the side rail (wide) or a topic chip (phone).
- Choose a card; in its quick look choose `读全文`.
- On a study page, choose the topic name in the breadcrumb (`nav` labelled `位置` in Chinese).

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Home.** Step `{ "go": "/zh/", "width": 1440 }`. `.site-rail .site-rail__item` counts 15, the current one is the home link, and `[data-wall] > li` counts 64 with `data-packed` on the wall.
- **Topic.** Step `{ "click": ".site-rail a[href$='/topics/drinking/']", "nav": true }`. The path is `/zh/topics/drinking/`, the rail marks it, the overview is there and `li[data-id=alcohol]` is on the wall.
- **Study.** Click `li[data-id=alcohol] .tile__link`, wait for `.peek[open] #peek-title`, then `{ "click": "[data-peek-full]", "nav": true }`. The path is `/zh/studies/alcohol/` and `.site-rail [data-within]` is the drinking topic.
- **Breadcrumb.** Step `{ "click": "nav[aria-label='位置'] a[href$='/topics/drinking/']", "nav": true }`. The path is `/zh/topics/drinking/` again.
- **Phone.** At width 390 the tab bar shows 4 items, the rail is `display: none`, and the wall has two columns.
- **Search.** Type `咖啡` into `#filter-q`. The URL becomes `?q=%E5%92%96%E5%95%A1` and the coffee card stays visible.
- **No JS.** Open `/zh/` with `"noScript": true`. All 64 cards show and `.dock` is `display: none`.
- **Proof.** Run `journeys/browse.json`.

## Gotchas

- Links are relative (`../topics/...`). Assert with `href$=` endings or with the resolved `a.href`, never raw `getAttribute('href')` equality.
- While a quick look is open the address bar holds the study's URL, so relative hrefs on the page resolve against it. Compare paths through `new URL(href, location.origin + '/zh/')`.
- The breadcrumb's `aria-label` is translated. Read it from the page before you write a selector for another language.
