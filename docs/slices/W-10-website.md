# W-10: website project, design and home page

Issues #354 (design), #362 (project) and #363 (home page).

## Scope

The website workspace `website/` (Astro and Starlight, base path `/basira/`), the Home, Demo and Download pages, three documentation pages from the user guide, the pictures, tests and a CI job. Nothing is deployed. There is no release and no video yet, and the pages say so. The Download page states the terms for users in the words the owner approved. The design is in [the design notes](../website/design.md).

## Pictures

`apps/desktop/e2e/website.capture.ts` takes the hero window, one picture for each of the 12 slices of the sample chest CT, and the brain MR, into `website/src/assets/app/`. It shares its helpers with the README capture (`e2e/capturing.ts`). The other pictures are the README's own. They show the Linux build without a system frame.

The footer shows the Smart Scientific Solutions (3S) logo, a lossless WebP of the owner's file, served by the site.

## Tests

`pnpm --filter website test:site`: 37 tests in Chromium against the built site, once as it is and once built with the sample data of `website/tests/data/`.

| Behaviour | Seen to fail with |
|---|---|
| Every internal link and asset answers under `/basira/` | the base path left off |
| Slider, buttons, keys | their listeners removed |
| Wheel only with focus, and the page scrolls on at the last slice | each condition removed |
| Drag | the picture left draggable (a real fault, found by this test and fixed) |
| One movement on first view, none with reduced motion, still picture without scripts | each guard removed |
| First load under 600 KB, slices under 1.2 MB | full PNG pictures loaded at once |
| Footer "Powered by" on Home and documentation, own picture, exact link, nothing asked of LinkedIn | footer component removed; another address |
| No release, no video; release by system, phone or Mac, video | each condition changed |
| "Watch" only where there is a video; the documentation's line on the release | the label and the line fixed to one state |
| Terms in both states; each installer's file, size, needs and check | the terms changed; the note shown for Linux; the installed size dropped |
| Next and previous through all chapters | a chapter skipped |
| No request to another host; documentation search; theme kept and shared | an outside picture; search off; choice not stored |
| Contrast 4.5:1 in both themes, one h1, visible focus | a pale colour, white on the dark theme's blue, a second h1, no outline |
| No sideways scroll, notice in view, narrow menu | a fixed width, a large top padding, the menu button unbound |

## Results

- Website tests: 37 passed. `pnpm lint`, `pnpm typecheck`, `pnpm test` (434 passed, 1 skipped in the desktop), `pnpm build` and `pnpm licenses:check` passed on Linux.
- First load of Home: 378 KB. The 12 slices: 106 KB.
- The README capture still runs (2 passed); its pictures were not replaced.
- Not run: the CI job on GitHub, Windows, Firefox, Safari, a screen reader, a real phone.

## Code review

Pages, components, data handling and the CI job were read on 2027-01-02, and the home page looked at in full length. Found: links that promised videos before there are any; corrected.

## Screenshots

| Light | Dark |
|---|---|
| ![Home, 1440x900, light](../screenshots/W-10/home-1440-light.png) | ![Home, 1440x900, dark](../screenshots/W-10/home-1440-dark.png) |
| ![Home, 1024x768, light](../screenshots/W-10/home-1024-light.png) | ![Home, 1024x768, dark](../screenshots/W-10/home-1024-dark.png) |
| ![Home, 390x844, light](../screenshots/W-10/home-390-light.png) | ![Home, 390x844, dark](../screenshots/W-10/home-390-dark.png) |
| ![Documentation page](../screenshots/W-10/docs-1440-light.png) | ![Demo page](../screenshots/W-10/demo-1440-dark.png) |
| ![Download page on a narrow screen](../screenshots/W-10/download-390-light.png) | ![Footer of Home](../screenshots/W-10/home-1440-dark-footer.png) |
| | ![Footer of a documentation page](../screenshots/W-10/docs-1440-dark-footer.png) |
