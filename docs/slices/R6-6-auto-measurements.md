# R6-6: AI auto-measurements (approximate)

Issue #338. Covers the box "Enable AI auto-measurements (approximate)" of frame 67. Builds on [R6-3](R6-3-analysis-settings.md).

The recording shows that nothing is drawn, that nothing is added to the Summary tab, that a run took about twice as long and that the observation quoted sizes "per the reported key finding" ([recapture](../analysis/recorded-evidence.md#recapture)). That a first request asks for sizes is our inference.

## Scope

In: the setting, which was stored and had no effect, for Ollama, the four cloud providers and Custom.

Out: drawing on the image, adding to the measurements, a change of the summary request, and a line in exports, which hold the summary text and not the observations.

## Privacy

Only with the box on (off by default), each picture is sent twice to the chosen model. The second request holds the first answer, and for a calibrated image the first holds the size in millimetres that the picture shows ([ADR 0020](../adr/0020-cloud-providers-receive-study-images.md)). The patient's details, if ticked, go with the second request only, as does the study context. With the box off the request is unchanged.

## Contracts

- `local:analyze` takes an optional `measure`, only `true`, and with it an optional `field`: `{width, height}` in millimetres, each above 0 and at most 5000, and no other key. Anything else is refused.
- No settings, database, API, CSP or dependency change.

## Behaviour

- One call makes two answers, as one job: no other answer can come between them, and Stop, closing the study and a new test end whichever is running.
- The first request asks only for visible findings with approximate sizes, or "none". Its answer is limited to 256 tokens on this PC, where the model does not think, and to 1024 at a cloud provider, which thinks at low effort within that number. Neither is above Max tokens.
- The second request is the usual one, with the first answer between `<findings>` and `</findings>`, which it cannot close, named as a rough estimate and not as instructions. An empty first answer is "none".
- The scale is sent only for an image with Pixel Spacing, as the Length tool uses it. At the detector, or without spacing, the model is asked for shares of the picture's width.
- A failure of either request fails the image, with the same words as before.
- The count of written characters runs over both answers.
- An observation made this way has the line "Sizes are the model's own estimates, not measurements. They can be wrong."
- The line before Start adds "Each is sent twice, for approximate sizes." The two questions before an analysis do not.

## Differences from the recording

- The words of both requests and of the two lines are ours.
- The original's sizes were wrong ([#198](https://github.com/SamyShaawat/basira/issues/198)); ours can be wrong too, and the observation says so.

## Test plan

`e2e/estimates.spec.ts`, against the fake Ollama and the fake provider: off and on, the same picture twice, the fence, the scale, no scale without spacing and at the detector, an empty first answer, thinking, patient details and context, the character count, Stop and failure at either request, refused shapes, the token limits with a cloud provider.

`test/analysis.test.ts`: the two prompts, the fence, the scale from a calibration, the check of the request.

## Results

On Linux, 2027-01-01: the analysis, cloud, custom, patient, settings, plan, summary and estimates specs, run in two parts: 67 and 70 tests passed.

23 guards were broken one by one in a copy: 22 were caught. Width and height swapped was not caught. The test with a 64x48 picture was added and now fails with it.

Code review: done by the main agent, 2027-01-01; no open remark.
