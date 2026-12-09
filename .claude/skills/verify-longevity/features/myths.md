# Check a popular claim

The popular-claims page is a wall of 30 claims from the original guide, ordered by verdict (wrong, partly right, no direct evidence) and then by evidence strength. Each card asks the reader's question, states the claim under `网上说`, gives the research answer under `研究实际发现`, and ends with the verdict and the evidence strength. The home wall mixes in the same cards, and a topic's overview links to its claims (`/zh/myths/?topic=eating`).

## Sub-features

- `myths-card` gives every card (`.tile--myth`) a question title and two `.tile__claim` lines, each with a `.kicker` label.
- `myths-open` opens the study through the quick look; its claim section repeats the short claim and its raw-data fold keeps the full original wording.
- `myths-topic` opens the wall filtered to one topic from a topic page's overview.
- `myths-home` mixes the same card into the home wall.

## How to get to it (user POV)

- Choose `流行说法` in the rail or the tab bar, or open `/zh/myths/`.
- On a topic page, choose `被核验的流行说法：N 条`.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Cards.** Step `{ "go": "/zh/myths/", "width": 1440 }`. There are 30 `.tile--myth`, each with `.tile__title` and two `.tile__claim .kicker`.
- **Open.** Click `li[data-id=nuts-general] .tile__link`, wait for the quick look, then `{ "click": "[data-peek-full]", "nav": true }`. `section[aria-labelledby=claim] blockquote` contains `39%`.
- **Topic.** `/zh/myths/?topic=eating` shows 12 cards, all eating.
- **Proof.** Run `journeys/myths.json`.

## Gotchas

- The short claim is one line; the full original is only in the raw-data fold. Open `details.raw > summary` before you assert on it.
