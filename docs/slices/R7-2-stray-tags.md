# R7-2: stray tags in an answer

Issue #385. Found in the live test with a real model (#344): a summary began with `<notes>` and ended with `</notes>`.

## Cause

Basira puts the observations between these tags, so that the model takes them as information and not as instructions. LFM3-VL 2B answers in the same form: 20 of 20 answers to the words of Basira's own summary request had both tags. The fake models of the tests never repeat them.

## Behaviour

- One tag at the start and one at the end of an answer are left out, in capitals too, for the blocks that were in that request: `<notes>`, `<findings>`, `<patient>`, `<series>`.
- A tag in the middle of an answer stays, as does one of a block that was not sent.
- While an answer is written, a tag that has only begun at its end is not shown.
- An answer of nothing but tags counts as no text, and the page says so.

Not covered: two tags in a row at one end, and a closing tag followed by more text. Neither was seen.

## Design

The tags are taken off in `request` of `main/assistant.ts`, which every answer of every provider passes. The request itself is unchanged: the tags keep the text of others apart from the instructions.

## Test plan

- `test/unfenced.test.ts`: the blocks of each request; the ends, the middle, a tag that has begun.
- `e2e/summary.spec.ts`: a summary between tags, in the editor and the preview; an answer of tags only.
- `e2e/patient.spec.ts`: a chat answer in pieces, with a check of everything the page ever showed.
- `e2e/analysis.spec.ts`: an observation with study context.

## Results

Windows, 2027-01-01.

- Unit tests: 426 passed, 5 skipped. In an earlier run two tests with a picture of 8 MB, in `analysis.test.ts` and `chat.test.ts`, ran past their 5 seconds. They take about 4 seconds on this PC without this change too.
- The ten end-to-end specs that involve AI or printing: 172 passed, 1 skipped (LibreOffice is not installed here).
- Lint and typecheck passed.
- Guards broken once each: without the change to the finished answer, all three new end-to-end tests failed; without holding back a tag that has begun, the chat test failed.
- By hand with the real model, once: six images and a summary, without tags.
- All other end-to-end tests, and Linux: left to CI.

Code review: by the author only, not by a second reviewer.
