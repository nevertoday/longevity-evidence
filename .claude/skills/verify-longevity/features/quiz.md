# Guess what the research found

The quiz page (`/zh/quiz/`) asks one study question at a time. The reader picks one of the four directions (`有益`, `有害`, `没看到效果`, `好坏不定`). The card then says `猜对了` or `没猜中`, turns the right choice solid, and shows the answer, the direction chip, the strength bars and a link to the study. After ten questions a score card shows a row of ten squares, `10 题猜对 N 题`, a one-line comment, `再来 10 题` and `复制成绩`. Questions come from the 49 studies with grade A to C outside the illness topic.

## Sub-features

- `quiz-round` asks ten questions in random order with `第 n / 10 题` above the card.
- `quiz-answer` reveals the answer after one click and locks the choices.
- `quiz-score` ends the round with the score, the squares, the comment and the two buttons.
- `quiz-nojs` lists all 49 questions with each answer in a `<details>` when scripts are off.
- `quiz-home` (only when `HOME_HERO` in `src/pages.ts` is `'quiz'`) puts one question at the top of the home page, followed by `再猜几题` linking to the quiz page.

## How to get to it (user POV)

- Choose `猜一猜` in the site navigation.
- Choose `先猜几题：你的健康直觉准吗？` on the home page or the myths page.

## Driving it with drive.ts

Preconditions:

- The baseline preconditions in `README.md` hold.

- **Round.** Step `{ "go": "/zh/quiz/", "width": 390 }`. Exactly one `.quiz-item:not([hidden])` shows, and `[data-quiz-progress]` reads `第 1 / 10 题`.
- **Answer.** Step `{ "click": ".quiz-item:not([hidden]) [data-choice='helps']" }`. `[data-quiz-result]` reads `猜对了` or `没猜中`, the `.quiz-reveal` is open, and the button whose `data-choice` equals the item's `data-answer` has `data-variant="primary"`.
- **Score.** Click `[data-quiz-next]` and a choice nine more times. The button then reads `看成绩`. After it, `[data-quiz-score]` matches `10 题猜对 N 题`.
- **Again.** Step `{ "click": "[data-quiz-again]" }`. The progress reads `第 1 / 10 题` again.
- **No scripts.** Step `{ "go": "/zh/quiz/", "noScript": true }`. There are 49 items, each with a `看答案` summary.
- **Proof.** Run `journeys/quiz.json`. The evidence holds `05-q1-before.png`, `10-q1-after.png`, `42-score.png`, `49-nojs.png`, `52-en-1440.png` and `55-ar-390.png`.

## Gotchas

- The order is random, so a journey cannot know the right answer in advance. Assert against the item's own `data-answer`, never a fixed choice.
- Every string the script shows rides on `data-*` attributes of `[data-quiz]`, so a missing translation shows up as an empty button, not a script error.
- `复制成绩` writes to the clipboard, which headless Chrome may refuse. The button keeps its label then. Do not count that as a failure.
