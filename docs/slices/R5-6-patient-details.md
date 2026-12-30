# R5-6: patient details in AI requests

Issue #322. Covers the box of frame 59 (ORC-11, ORC-16) and [ADR 0022](../adr/0022-patient-details-when-ticked.md).

## Scope

In: the box in Settings > AI providers > Privacy, for every provider. Out: sex and age, which the original always sends and Basira does not.

## Contracts

- `local:analyze`, `local:chat` and `local:summary` take an optional `patient`: `{name, id, birth}` and no other key, each at most 128 characters on one line. Main writes the words around them.
- The page now gets patient ID and birth date with a study. It shows neither.
- Settings: new field `patient`. Anything but `true` is off.
- "Let AI choose the series" never takes them.

## Behaviour

- Off by default. Save keeps it, Cancel does not.
- Ticked: Analyze, Chat, Summary and the two questions before an analysis say "The patient's name, ID and birth date are sent too, as chosen in Settings."
- The details are fenced and named as information, not instructions. A missing one is "not given".
- With several studies open, the details are those of the study whose images are sent.

## Test plan

`e2e/patient.spec.ts` (3): off and on through an analysis, a chat and a summary; a restart and Cancel; a cloud provider. `test/patient.test.ts` (4): the fields, the check of each request, the words, the stored value.

## Results

On Windows, 2026-12-30: 3 end-to-end tests passed; unit tests 368 passed, 5 skipped. They failed when the details were sent without the box, when the setting was not kept and when it was on by default. Not broken on purpose: each of the three requests by itself.
