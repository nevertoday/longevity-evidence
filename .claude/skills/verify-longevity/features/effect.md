# See how big the difference is

A study page shows how large the reported difference is. One plain sentence ("风险约低 15%，很可能低 11% 到 18%。") sits above a dot on a bar: the dot is the study's ratio, the bar its 95% interval, on a log axis from 0.25 to 4 with "no difference" in the middle.

## Sub-features

- `effect-say` turns the ratio into a sentence. Interval below 1 reads lower, above 1 reads higher, across 1 reads unsure.
- `effect-plot` puts the dot and bar where the numbers say, the same axis for every study.
- `effect-compare` labels the chart with the record's comparison (group A vs group B), since a ratio is always A's risk over B's.
- `effect-rtl` mirrors the axis in Arabic: lower risk on the right.
- `effect-none` leaves the section out for grade D studies and for records with several ratios, no interval, or no ratio.

## How to get to it (user POV)

- Open a study page and scroll past 为什么这么说. The section is 差别有多大.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Lower.** `/zh/studies/coffee/` (RR 0.85, 0.82–0.89). `.effect__say` reads `风险约低 15%，很可能低 11% 到 18%。` The dot's centre sits at 44.1% of `.effect-plot`'s width from the start.
- **Higher.** `/zh/studies/toothbrushing/` (HR 1.25). The sentence reads `风险约高 25%，很可能高 21% 到 28%。` and `.effect__compare` holds `很少/从不刷牙 vs 规律刷牙`.
- **Unsure.** `/zh/studies/vitamin-d-general-population/` (HR 0.99, 0.87–1.12) reads `可能低 13%，也可能高 12%，说不准有没有差别。`
- **None.** `/zh/studies/calorie-restriction/` (grade D) and `/zh/studies/alcohol/` (three ratios) have no `#effect`.
- **Arabic.** `/ar/studies/coffee/` puts the dot 44.1% from the right edge.
- **Proof.** Run `journeys/effect.json`. The evidence holds `08-coffee-zh-390.png`, `14-vitamin-d-zh-390.png`, `22-coffee-ar-390.png` and `26-osa-en-1440-dark.png`.

## Gotchas

- Expected positions come from `(log2(ratio) + 2) * 25`. Work them out before writing an assertion.
- The parser reads upstream's English `effect` and `ci` text in `src/model.ts` (`parseEffect`). If upstream rewrites those fields, the count of studies with a chart changes. 30 of 64 have one today (33 parse, 3 are grade D).
- A narrow interval hides under the dot (coffee's bar is about 11 px wide at 390). That is a precise result, not a bug.
